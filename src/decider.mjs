// ALEPH SDP 엔진이 검증한 요청만 처리합니다.
// 6단계: 등록된 기기만 접근을 허용합니다.

export const RULE_IDS = Object.freeze([
  'device_registered',
  'step_up_required',
  'resource_scope',
]);

// Stage 7: inspect engine-provided fixture signals only.
export function inspectSignals(request) {
  const signals = request.signals;

  if (
    !signals ||
    typeof signals !== 'object' ||
    Array.isArray(signals) ||
    signals.source !== 'judge_fixture'
  ) {
    return null;
  }

  const region = ['local', 'foreign'].includes(signals.region)
    ? signals.region
    : null;

  const network = ['usual', 'unusual'].includes(signals.network)
    ? signals.network
    : null;

  const hour = Number.isInteger(signals.hour)
    && signals.hour >= 0
    && signals.hour <= 23
    ? signals.hour
    : null;

  const events = request.recentEvents;

  const validEvents = Array.isArray(events)
    && events.length <= 12
    && events.every(event =>
      event &&
      typeof event === 'object' &&
      typeof event.kind === 'string' &&
      event.kind.length > 0 &&
      Number.isFinite(event.ageSeconds) &&
      event.ageSeconds >= 0 &&
      Number.isInteger(event.count) &&
      event.count >= 0
    );

  return {
    source: 'judge_fixture',
    region,
    network,
    hour,
    recentEvents: validEvents
      ? events.map(event => ({
          kind: event.kind,
          ageSeconds: event.ageSeconds,
          count: event.count,
        }))
      : null,
  };
}

// Stage 7: detect combined risk signals.
function requiresStepUp(signals) {
  if (!signals) return false;

  const unusualHour =
    Number.isInteger(signals.hour)
    && signals.hour >= 0
    && signals.hour <= 5;

  const unusualNetwork =
    signals.network === 'unusual';

  const recentRiskCount =
    (signals.recentEvents ?? [])
      .filter(event =>
        event.kind === 'risk_signal'
        && event.ageSeconds <= 300
      )
      .reduce((total, event) =>
        total + event.count, 0
      );

  return unusualHour
    && unusualNetwork
    && recentRiskCount >= 20;
}


// Stage 8: exact resource and method boundaries.
function allowsResource(request) {
  const { service, method, path, route, queryLength } = request;

  if (typeof path !== 'string' || queryLength !== 0) {
    return false;
  }

  if (/[\s\u0000-\u001f\u007f]/u.test(path)) {
    return false;
  }

  // Personal memo: one resource ID only.
  if (service === 'notes') {
    if (!['GET', 'PUT', 'DELETE'].includes(method)) {
      return false;
    }

    const judgePath = path.startsWith('/notes/');

    if (judgePath && method !== 'GET') {
      return false;
    }

    const match = judgePath
      ? /^\/notes\/([^/\\?#%]+)$/u.exec(path)
      : /^\/api\/memos\/([^/\\?#%]+)$/u.exec(path);

    if (!match) return false;

    const id = match[1].toLowerCase();

    if (['.', '..', 'export'].includes(id)) {
      return false;
    }

    if (judgePath) {
      return route === 'GET /notes/:id';
    }

    return route === method + ' /api/memos/:id';
  }

  // Class notices: read only.
  if (service === 'notices') {
    return method === 'GET'
      && path === '/api/training-memos'
      && route === 'GET /api/training-memos';
  }

  // Instructor materials and unknown services.
  return false;
}

export async function decide(request) {
  const response = {
    schema: 'aleph.decision.v1',
    requestId: request.requestId,
    decision: 'allow',
    reasonCode: 'approved',
    ruleIds: ['device_registered'],
  };

  // Stage 6: deny unregistered devices first.
  if (request.deviceRegistered !== true) {
    return {
      ...response,
      decision: 'deny',
      reasonCode: 'device_not_registered',
    };
  }


  // Stage 8: deny forbidden resources before step-up.
  if (!allowsResource(request)) {
    return {
      ...response,
      decision: 'deny',
      reasonCode: 'route_not_allowed',
      ruleIds: ['device_registered', 'resource_scope'],
    };
  }

  response.ruleIds.push('resource_scope');

  // Stage 7: evaluate trusted fixture signals.
  const signals = inspectSignals(request);

  if (requiresStepUp(signals)) {
    const stepUp = request.stepUp;

    const verifiedStepUp =
      stepUp?.verified === true
      && Number.isFinite(stepUp.authAgeSeconds)
      && stepUp.authAgeSeconds >= 0
      && stepUp.authAgeSeconds <= 900;

    if (verifiedStepUp) {
      return {
        ...response,
        ruleIds: [...response.ruleIds, 'step_up_required'],
      };
    }

    return {
      ...response,
      decision: 'step_up',
      reasonCode: 'step_up_required',
      ruleIds: [...response.ruleIds, 'step_up_required'],
    };
  }

  return response;
}
