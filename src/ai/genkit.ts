import {genkit} from 'genkit';
import { googleAI } from '@genkit-ai/google-genai';
import { GOOGLE_AI_API_KEY } from '@/lib/config';

export const ai = genkit({
  plugins: [
    googleAI({
      apiKey: GOOGLE_AI_API_KEY,
      }),
  ],
});
