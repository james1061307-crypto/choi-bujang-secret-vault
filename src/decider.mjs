// ALEPH SDP 엔진이 검증한 요청만 처리합니다.
// 6단계: 등록된 기기만 접근을 허용합니다.

export const RULE_IDS = Object.freeze([
  'device_registered',
  'step_up_required',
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
        ruleIds: [
          'device_registered',
          'step_up_required',
        ],
      };
    }

    return {
      ...response,
      decision: 'step_up',
      reasonCode: 'step_up_required',
      ruleIds: [
        'device_registered',
        'step_up_required',
      ],
    };
  }

  return response;
}
