import { env } from '../config/env.js';
import { HttpError } from '../middleware/errorHandler.js';

export async function callMlRecommend(payload) {
  let response;
  try {
    response = await fetch(`${env.mlServiceUrl}/recommend`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
  } catch (err) {
    throw new HttpError(
      503,
      `Recommendation service is unavailable at ${env.mlServiceUrl}. Start the Python FastAPI service and retry.`,
      { cause: err.message }
    );
  }

  if (!response.ok) {
    const text = await response.text();
    throw new HttpError(
      502,
      `Recommendation service returned status ${response.status}`,
      { body: text }
    );
  }

  return response.json();
}

export async function getMlModelInfo() {
  try {
    const res = await fetch(`${env.mlServiceUrl}/model-info`);
    if (!res.ok) return { available: false, status: res.status };
    const data = await res.json();
    return { available: true, ...data };
  } catch (err) {
    return { available: false, error: err.message };
  }
}
