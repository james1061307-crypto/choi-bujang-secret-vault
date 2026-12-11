import { collectOperations } from '../src/operations.mjs';

export default async function handler(request, response) {
  response.setHeader('Cache-Control', 'no-store');

  if (request.method !== 'GET') {
    response.setHeader('Allow', 'GET');

    return response.status(405).json({
      error: 'METHOD_NOT_ALLOWED'
    });
  }

  try {
    const report = await collectOperations();

    console.info(
      '[operations-summary]',
      JSON.stringify(report)
    );

    return response.status(200).json(report);
  } catch {
    return response.status(503).json({
      error: 'OPERATIONS_UNAVAILABLE'
    });
  }
}
