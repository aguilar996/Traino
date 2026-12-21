// Traino Cloud API v2
// React + Cloudflare Access + D1

const JWKS_CACHE_MS = 10 * 60 * 1000;

const jwksCache = new Map();

function json(data, status = 200) {
  return Response.json(data, {
    status,
    headers: {
      'Cache-Control': 'no-store'
    }
  });
}

// =====================================================
// CLOUDFLARE ACCESS
// =====================================================

function decodeBase64Url(value) {
  const normalized = value
    .replace(/-/g, '+')
    .replace(/_/g, '/');

  const padded = normalized.padEnd(
    Math.ceil(normalized.length / 4) * 4,
    '='
  );

  return Uint8Array.from(
    atob(padded),
    character => character.charCodeAt(0)
  );
}

function decodeJwtPart(value) {
  return JSON.parse(
    new TextDecoder().decode(
      decodeBase64Url(value)
    )
  );
}

async function getAccessKeys(issuer, force = false) {
  const cached = jwksCache.get(issuer);

  if (
    !force &&
    cached?.keys &&
    cached.expiresAt > Date.now()
  ) {
    return cached.keys;
  }

  if (cached?.promise) {
    return cached.promise;
  }

  const promise = (async () => {
    const response = await fetch(
      `${issuer}/cdn-cgi/access/certs`
    );

    if (!response.ok) {
      throw new Error('Unable to retrieve Access keys');
    }

    const certificates = await response.json();

    if (!Array.isArray(certificates.keys)) {
      throw new Error('Invalid Access certificates');
    }

    jwksCache.set(issuer, {
      keys: certificates.keys,
      expiresAt: Date.now() + JWKS_CACHE_MS
    });

    return certificates.keys;
  })();

  jwksCache.set(issuer, {
    keys: cached?.keys,
    expiresAt: cached?.expiresAt ?? 0,
    promise
  });

  try {
    return await promise;
  } catch (error) {
    jwksCache.delete(issuer);
    throw error;
  }
}

async function verifyAccessIdentity(request, env) {
  const token = request.headers.get(
    'Cf-Access-Jwt-Assertion'
  );

  if (
    !token ||
    !env.TEAM_DOMAIN ||
    !env.POLICY_AUD
  ) {
    throw new Error(
      'Missing authentication configuration'
    );
  }

  const parts = token.split('.');

  if (parts.length !== 3) {
    throw new Error('Invalid JWT format');
  }

  const header = decodeJwtPart(parts[0]);
  const payload = decodeJwtPart(parts[1]);

  if (
    header.alg !== 'RS256' ||
    typeof header.kid !== 'string'
  ) {
    throw new Error('Unsupported JWT algorithm');
  }

  const issuer = env.TEAM_DOMAIN.replace(/\/$/, '');

  let keys = await getAccessKeys(issuer);

  let jwk = keys.find(
    key =>
      key.kid === header.kid &&
      key.kty === 'RSA'
  );

  if (!jwk) {
    keys = await getAccessKeys(issuer, true);

    jwk = keys.find(
      key =>
        key.kid === header.kid &&
        key.kty === 'RSA'
    );
  }

  if (!jwk) {
    throw new Error('Access signing key not found');
  }

  const publicKey = await crypto.subtle.importKey(
    'jwk',
    jwk,
    {
      name: 'RSASSA-PKCS1-v1_5',
      hash: 'SHA-256'
    },
    false,
    ['verify']
  );

  const signedData = new TextEncoder().encode(
    `${parts[0]}.${parts[1]}`
  );

  const signatureValid = await crypto.subtle.verify(
    'RSASSA-PKCS1-v1_5',
    publicKey,
    decodeBase64Url(parts[2]),
    signedData
  );

  if (!signatureValid) {
    throw new Error('Invalid JWT signature');
  }

  const now = Math.floor(Date.now() / 1000);

  if (
    payload.iss !== issuer ||
    !Array.isArray(payload.aud) ||
    !payload.aud.includes(env.POLICY_AUD) ||
    !Number.isInteger(payload.exp) ||
    payload.exp <= now ||
    !Number.isInteger(payload.nbf) ||
    payload.nbf > now ||
    payload.type !== 'app' ||
    typeof payload.sub !== 'string' ||
    !payload.sub
  ) {
    throw new Error('Invalid JWT claims');
  }

  return {
    sub: payload.sub,
    email:
      typeof payload.email === 'string'
        ? payload.email
        : null
  };
}

// =====================================================
// USER IDENTITY
// =====================================================

async function getAuthenticatedUser(request, env) {
  const identity = await verifyAccessIdentity(
    request,
    env
  );

  const user = await env.DB.prepare(`
    SELECT
      u.id,
      u.display_name
    FROM user_identities i
    INNER JOIN users u
      ON u.id = i.user_id
    WHERE i.access_sub = ?
  `)
    .bind(identity.sub)
    .first();

  return {
    identity,
    user: user ?? null
  };
}

// =====================================================
  // =====================================================
  // AUTOMATIC ACCOUNT PROVISIONING (AFTER VERIFIED ACCESS JWT)
  // =====================================================
  async function provisionAuthenticatedUser(identity, env) {
    // Existing identities are never modified. The stable, opaque ID makes
    // concurrent first logins idempotent without using email as a primary key.
    const bytes = await crypto.subtle.digest(
      'SHA-256', new TextEncoder().encode(identity.sub)
    );
    const userId = 'usr_' + Array.from(new Uint8Array(bytes))
      .map(byte => byte.toString(16).padStart(2, '0')).join('').slice(0, 32);
    const prefix = typeof identity.email === 'string'
      ? identity.email.split('@')[0].replace(/[._-]+/g, ' ').trim() : '';
    const displayName = prefix.slice(0, 60) || 'Usuario Traino';

    // D1 batch executes both statements in a single transaction.
    // The identity mapping is the authoritative source on subsequent logins.
    await env.DB.batch([
      env.DB.prepare(`
        INSERT INTO users (id, display_name)
        VALUES (?, ?)
        ON CONFLICT(id) DO NOTHING
      `).bind(userId, displayName),
      env.DB.prepare(`
        INSERT INTO user_identities (access_sub, user_id)
        VALUES (?, ?)
        ON CONFLICT(access_sub) DO NOTHING
      `).bind(identity.sub, userId)
    ]);
    return env.DB.prepare(`
      SELECT u.id, u.display_name
      FROM user_identities i
      INNER JOIN users u ON u.id = i.user_id
      WHERE i.access_sub = ?
    `).bind(identity.sub).first();
  }
// VALIDATION
// =====================================================

function validWorkout(workout) {
  return Boolean(
    workout &&
    typeof workout.id === 'string' &&
    workout.id.length > 0 &&
    typeof workout.workoutName === 'string' &&
    workout.workoutName.length > 0 &&
    typeof workout.startedAt === 'string' &&
    !Number.isNaN(Date.parse(workout.startedAt)) &&
    (
      workout.completedAt == null ||
      (
        typeof workout.completedAt === 'string' &&
        !Number.isNaN(
          Date.parse(workout.completedAt)
        )
      )
    ) &&
    Array.isArray(workout.sets) &&
    workout.sets.length <= 500
  );
}

function validSet(set) {
  return Boolean(
    set &&
    typeof set.exerciseId === 'string' &&
    set.exerciseId.length > 0 &&
    typeof set.exerciseName === 'string' &&
    set.exerciseName.length > 0 &&
    Number.isInteger(set.setNumber) &&
    set.setNumber > 0 &&
    (
      set.reps == null ||
      (
        Number.isInteger(set.reps) &&
        set.reps >= 0
      )
    ) &&
    (
      set.weightValue == null ||
      (
        typeof set.weightValue === 'number' &&
        Number.isFinite(set.weightValue) &&
        set.weightValue >= 0
      )
    ) &&
    (
      set.weightUnit == null ||
      set.weightUnit === 'lb' ||
      set.weightUnit === 'kg'
    ) &&
    typeof set.completedAt === 'string' &&
    !Number.isNaN(Date.parse(set.completedAt))
  );
}

function validCardio(cardio) {
  if (cardio == null) return true;
  if (!cardio || typeof cardio !== 'object' || Array.isArray(cardio)) return false;
  if (!Number.isInteger(cardio.durationSeconds) || cardio.durationSeconds < 0 || cardio.durationSeconds > 86400) return false;
  const validNumber = (value, min, max) => value == null || (typeof value === 'number' && Number.isFinite(value) && value >= min && value <= max);
  const validLevel = value => value == null || (Number.isInteger(value) && value >= 1 && value <= 20);
  return validNumber(cardio.speedKph, 0, 30) && validNumber(cardio.inclinePercent, 0, 30) &&
    validLevel(cardio.crossRamp) && validLevel(cardio.resistance);
}

function validatePayload(body) {
  if (!validWorkout(body)) {
    return 'Invalid workout payload';
  }

  if (!body.sets.every(validSet)) {
    return 'Invalid set payload';
  }
  if (!body.sets.every(set => validCardio(set.cardio))) {
    return 'Invalid cardio payload';
  }

  if (
    !Number.isInteger(body.expectedVersion) ||
    body.expectedVersion < 0
  ) {
    return 'Invalid expectedVersion';
  }

  const keys = new Set();

  for (const set of body.sets) {
    const key = JSON.stringify([
      set.exerciseId,
      set.setNumber
    ]);

    if (keys.has(key)) {
      return 'Duplicate exercise set';
    }

    keys.add(key);
  }

  return null;
}

// =====================================================
// CLOUD SYNC V2
// =====================================================

function prepareSetStatement(
  env,
  workoutId,
  userId,
  set,
  writeToken,
  newVersion
) {
  return env.DB.prepare(`
    INSERT INTO workout_sets (
      workout_id,
      exercise_id,
      exercise_name,
      set_number,
      reps,
      weight_text,
      weight_value,
      weight_unit,
      completed_at
    )
    SELECT ?, ?, ?, ?, ?, ?, ?, ?, ?
    WHERE EXISTS (
      SELECT 1
      FROM workouts
      WHERE id = ?
        AND user_id = ?
        AND updated_at = ?
        AND version = ?
    )
    ON CONFLICT (
      workout_id,
      exercise_id,
      set_number
    )
    DO UPDATE SET
      exercise_name = excluded.exercise_name,
      reps = excluded.reps,
      weight_text = excluded.weight_text,
      weight_value = excluded.weight_value,
      weight_unit = excluded.weight_unit,
      completed_at = excluded.completed_at
  `).bind(
    workoutId,
    set.exerciseId,
    set.exerciseName,
    set.setNumber,
    set.reps ?? null,
    set.weightText ?? null,
    set.weightValue ?? null,
    set.weightUnit ?? null,
    set.completedAt,
    workoutId,
    userId,
    writeToken,
    newVersion
  );
}

function prepareCardioStatement(env, workoutId, userId, set, writeToken, newVersion) {
  const cardio = set.cardio;
  return env.DB.prepare(`
    INSERT INTO workout_cardio (
      workout_id, exercise_id, set_number, duration_seconds,
      speed_kph, incline_percent, cross_ramp, resistance, completed_at
    )
    SELECT ?, ?, ?, ?, ?, ?, ?, ?, ?
    WHERE EXISTS (
      SELECT 1 FROM workouts
      WHERE id = ? AND user_id = ? AND updated_at = ? AND version = ?
    )
    ON CONFLICT (workout_id, exercise_id, set_number)
    DO UPDATE SET
      duration_seconds = excluded.duration_seconds,
      speed_kph = excluded.speed_kph,
      incline_percent = excluded.incline_percent,
      cross_ramp = excluded.cross_ramp,
      resistance = excluded.resistance,
      completed_at = excluded.completed_at
  `).bind(
    workoutId, set.exerciseId, set.setNumber, cardio.durationSeconds,
    cardio.speedKph ?? null, cardio.inclinePercent ?? null,
    cardio.crossRamp ?? null, cardio.resistance ?? null, set.completedAt,
    workoutId, userId, writeToken, newVersion
  );
}

async function saveWorkoutV2(env, workout, userId) {
  const expectedVersion = workout.expectedVersion;
  const newVersion = expectedVersion + 1;

  const writeToken = crypto.randomUUID();

  const createStatement = env.DB.prepare(`
    INSERT INTO workouts (
      id,
      user_id,
      workout_name,
      started_at,
      completed_at,
      version,
      updated_at
    )
    SELECT ?, ?, ?, ?, ?, 1, ?
    WHERE ? = 0
    ON CONFLICT(id) DO NOTHING
  `).bind(
    workout.id,
    userId,
    workout.workoutName,
    workout.startedAt,
    workout.completedAt ?? null,
    writeToken,
    expectedVersion
  );

  const updateStatement = env.DB.prepare(`
    UPDATE workouts
    SET
      workout_name = ?,
      started_at = ?,
      completed_at = ?,
      version = version + 1,
      updated_at = ?
    WHERE id = ?
      AND user_id = ?
      AND version = ?
      AND ? > 0
  `).bind(
    workout.workoutName,
    workout.startedAt,
    workout.completedAt ?? null,
    writeToken,
    workout.id,
    userId,
    expectedVersion,
    expectedVersion
  );

  const statements = [
    createStatement,
    updateStatement
  ];

  for (const set of workout.sets) {
    statements.push(
      prepareSetStatement(
        env,
        workout.id,
        userId,
        set,
        writeToken,
        newVersion
      )
    );
  }

  for (const set of workout.sets) {
    if (set.cardio != null) statements.push(prepareCardioStatement(env, workout.id, userId, set, writeToken, newVersion));
  }
  const results = await env.DB.batch(statements);

  const created = results[0]?.meta?.changes ?? 0;
  const updated = results[1]?.meta?.changes ?? 0;

  if (created + updated !== 1) {
    const current = await env.DB.prepare(`
      SELECT version
      FROM workouts
      WHERE id = ?
        AND user_id = ?
    `)
      .bind(workout.id, userId)
      .first();

    return {
      status: 409,
      body: {
        ok: false,
        error: 'Version conflict',
        workoutId: workout.id,
        expectedVersion,
        serverVersion: current?.version ?? null
      }
    };
  }

  return {
    status: 200,
    body: {
      ok: true,
      userId,
      synced: {
        workoutId: workout.id,
        sets: workout.sets.length,
        version: newVersion,
        updatedAt: writeToken
      }
    }
  };
}

// =====================================================
// HISTORY READ
// =====================================================

async function readHistory(env, userId) {
  const result = await env.DB.prepare(`
    SELECT
      id,
      workout_name,
      started_at,
      completed_at,
      version,
      updated_at
    FROM workouts
    WHERE user_id = ?
    ORDER BY started_at DESC
  `)
    .bind(userId)
    .all();

  const workouts = [];

  for (const workout of result.results) {
    const setsResult = await env.DB.prepare(`
      SELECT
        exercise_id,
        exercise_name,
        set_number,
        reps,
        weight_text,
        weight_value,
        weight_unit,
        completed_at
      FROM workout_sets
      WHERE workout_id = ?
      ORDER BY completed_at ASC
    `)
      .bind(workout.id)
      .all();

    const cardioResult = await env.DB.prepare(`
      SELECT exercise_id, set_number, duration_seconds, speed_kph,
             incline_percent, cross_ramp, resistance
      FROM workout_cardio
      WHERE workout_id = ?
    `).bind(workout.id).all();
    const cardioBySet = new Map(cardioResult.results.map(row => [
      JSON.stringify([row.exercise_id, row.set_number]), row
    ]));

    workouts.push({
      id: workout.id,
      workoutName: workout.workout_name,
      startedAt: workout.started_at,
      completedAt:
        workout.completed_at ?? undefined,
      version: workout.version,
      updatedAt:
        workout.updated_at ?? undefined,
      sets: setsResult.results.map(set => ({
        exerciseId: set.exercise_id,
        exerciseName: set.exercise_name,
        setNumber: set.set_number,
        reps: set.reps ?? undefined,
        weightText:
          set.weight_text ?? undefined,
        weightValue:
          set.weight_value ?? undefined,
        weightUnit:
          set.weight_unit ?? undefined,
        completedAt: set.completed_at,
        ...(cardioBySet.has(JSON.stringify([set.exercise_id, set.set_number]))
          ? (() => {
              const row = cardioBySet.get(JSON.stringify([set.exercise_id, set.set_number]));
              return { cardio: {
                durationSeconds: row.duration_seconds,
                ...(row.speed_kph != null ? { speedKph: row.speed_kph } : {}),
                ...(row.incline_percent != null ? { inclinePercent: row.incline_percent } : {}),
                ...(row.cross_ramp != null ? { crossRamp: row.cross_ramp } : {}),
                ...(row.resistance != null ? { resistance: row.resistance } : {})
              } };
            })()
          : {})
      }))
    });
  }

  return workouts;
}

// =====================================================
// HTTP ROUTES
// =====================================================

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
if (
  request.method === 'GET' &&
  url.pathname === '/api/auth/complete'
) {
  try {
    await verifyAccessIdentity(request, env);

    return Response.redirect(
      `${url.origin}/?auth=complete`,
      302
    );
  } catch {
    return json({
      ok: false,
      error: 'Authentication required'
    }, 401);
  }
}
    // ---------------------------------------------
    // HEALTH
    // ---------------------------------------------

    if (
      request.method === 'GET' &&
      url.pathname === '/api/health'
    ) {
      try {
        const database = await env.DB.prepare(`
          SELECT 1 AS connected
        `).first();

        return json({
          ok: true,
          service: 'traino',
          database: 'connected',
          databaseReady: Boolean(database),
          protocol: 'v2',
          timestamp: new Date().toISOString()
        });
      } catch {
        return json({
          ok: false,
          error: 'Database unavailable'
        }, 500);
      }
    }

    // ---------------------------------------------
    // CURRENT USER
    // ---------------------------------------------

    if (
      request.method === 'GET' &&
      url.pathname === '/api/me'
    ) {
      let account;

      try {
        account = await getAuthenticatedUser(
          request,
          env
        );
      } catch (error) {
        console.warn(
          '[Traino] Authentication failed:',
          error instanceof Error
            ? error.message
            : 'Unknown error'
        );

        return json({
          ok: false,
          authenticated: false,
          error: 'Authentication required'
        }, 401);
      }

        if (!account.user) {
          try {
            account.user = await provisionAuthenticatedUser(account.identity, env);
            if (!account.user) throw new Error('Provisioning returned no user');
          } catch (error) {
            console.error('[Traino] User provisioning failed:', error);
            return json({ ok: false, authenticated: true, error: 'Account provisioning unavailable' }, 503);
          }
        }
        return json({
          ok: true,
          authenticated: true,
          identity: account.identity,
        user: account.user
          ? {
              id: account.user.id,
              displayName:
                account.user.display_name
            }
          : null
      });
    }

    // ---------------------------------------------
    // HISTORY
    // ---------------------------------------------

    if (
      request.method === 'GET' &&
      url.pathname === '/api/history'
    ) {
      let account;

      try {
        account = await getAuthenticatedUser(
          request,
          env
        );
      } catch {
        return json({
          ok: false,
          error: 'Authentication required'
        }, 401);
      }

      if (!account.user) {
        return json({
          ok: false,
          error: 'Account not registered'
        }, 403);
      }

      try {
        const workouts = await readHistory(
          env,
          account.user.id
        );

        return json({
          ok: true,
          userId: account.user.id,
          workouts
        });
      } catch {
        return json({
          ok: false,
          error: 'History unavailable'
        }, 500);
      }
    }

    // ---------------------------------------------
    // CLOUD SYNC V2
    // ---------------------------------------------

    if (
      request.method === 'POST' &&
      url.pathname === '/api/history/sync-v2'
    ) {
      let account;

      try {
        account = await getAuthenticatedUser(
          request,
          env
        );
      } catch {
        return json({
          ok: false,
          error: 'Authentication required'
        }, 401);
      }

      if (!account.user) {
        return json({
          ok: false,
          error: 'Account not registered'
        }, 403);
      }

      try {
        const body = await request.json();
        const error = validatePayload(body);

        if (error) {
          return json({
            ok: false,
            error
          }, 400);
        }

        const result = await saveWorkoutV2(
          env,
          body,
          account.user.id
        );

        return json(
          result.body,
          result.status
        );
      } catch (error) {
        console.error(
          '[Traino] Sync v2 failed:',
          error
        );

        return json({
          ok: false,
          error: 'Synchronization failed'
        }, 500);
      }
    }

    // ---------------------------------------------
    // RETIRED ENDPOINTS
    // ---------------------------------------------

    if (
      request.method === 'POST' &&
      url.pathname === '/api/history/sync'
    ) {
      return json({
        ok: false,
        error: 'Sync v1 retired'
      }, 410);
    }

    if (
      request.method === 'POST' &&
      url.pathname === '/api/history/import'
    ) {
      return json({
        ok: false,
        error: 'Legacy import disabled'
      }, 410);
    }

    // ---------------------------------------------
    // UNKNOWN API ROUTES
    // ---------------------------------------------

    if (url.pathname.startsWith('/api/')) {
      return json({
        ok: false,
        error: 'Not found'
      }, 404);
    }

    // ---------------------------------------------
    // REACT STATIC ASSETS
    // ---------------------------------------------

    return env.ASSETS.fetch(request);
  }
};
