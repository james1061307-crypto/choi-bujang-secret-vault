// ALEPH SDP 엔진이 검증한 요청만 처리합니다.
// 6단계: 등록된 기기만 접근을 허용합니다.

export const RULE_IDS = Object.freeze([
  'device_registered',
]);

export async function decide(request) {
  const registered = request.deviceRegistered === true;

  return {
    schema: 'aleph.decision.v1',
    requestId: request.requestId,
    decision: registered ? 'allow' : 'deny',
    reasonCode: registered
      ? 'approved'
      : 'device_not_registered',
    ruleIds: ['device_registered'],
  };
}