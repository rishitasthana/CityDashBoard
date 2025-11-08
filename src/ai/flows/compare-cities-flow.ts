
'use server';

/**
 * @fileOverview Compares the weather of two cities and provides a travel recommendation, including flight search links.
 *
 * - compareCities - A function that generates the comparison.
 * - CompareCitiesInput - The input type for the compareCities function.
 * - CompareCitiesOutput - The return type for the compareCities function.
 */

import {ai} from '@/ai/genkit';
import {googleAI} from '@genkit-ai/google-genai';
import {z} from 'genkit';
import { GOOGLE_AI_API_KEY } from '@/lib/config';

// Tool to find flight information
const findFlightsTool = ai.defineTool(
  {
    name: 'findFlights',
    description: 'Finds flight information between two cities and returns search URLs.',
    inputSchema: z.object({
      originCity: z.string().describe('The starting city for the flight search.'),
      destinationCity: z.string().describe('The destination city for the flight search.'),
    }),
    outputSchema: z.object({
      flights: z.array(z.object({
        source: z.string().describe('The name of the flight search engine, e.g., Google Flights.'),
        url: z.string().url().describe('The direct URL to the flight search results page.'),
      })),
    }),
  },
  async ({ originCity, destinationCity }) => {
    const googleFlightsUrl = `https://www.google.com/flights?q=flights+from+${encodeURIComponent(originCity)}+to+${encodeURIComponent(destinationCity)}`;
    const skyscannerUrl = `https://www.skyscanner.com/transport/flights/${encodeURIComponent(originCity.substring(0, 4))}/${encodeURIComponent(destinationCity.substring(0, 4))}`;
    const kayakUrl = `https://www.kayak.com/flights/${encodeURIComponent(originCity)}-${encodeURIComponent(destinationCity)}`;
    
    return {
      flights: [
        { source: 'Google Flights', url: googleFlightsUrl },
        { source: 'Skyscanner', url: skyscannerUrl },
        { source: 'Kayak', url: kayakUrl },
      ],
    };
  }
);


const CityWeatherInputSchema = z.object({
  name: z.string().describe("The city's name."),
  temperature: z.number().describe('The current temperature in Celsius.'),
  weatherConditions: z.string().describe('A description of the current weather conditions, e.g., sunny, cloudy, rainy.'),
  dailyForecast: z.array(z.object({
    day: z.string(),
    highTemperature: z.number(),
    lowTemperature: z.number(),
    weatherConditions: z.string(),
  })).describe("The 7-day forecast for the city."),
});

const CompareCitiesInputSchema = z.object({
  cityA: CityWeatherInputSchema.describe("The weather data for the origin city."),
  cityB: CityWeatherInputSchema.describe("The weather data for the destination city."),
});
export type CompareCitiesInput = z.infer<typeof CompareCitiesInputSchema>;

const CompareCitiesOutputSchema = z.object({
  recommendation: z.string().describe('A detailed, helpful, and friendly recommendation on whether it is a good idea to travel. It should be at least 3 sentences long and use markdown for formatting.'),
  flightInfo: z.array(z.object({
      source: z.string(),
      url: z.string().url(),
  })).describe('An array of flight search engine links.'),
});
export type CompareCitiesOutput = z.infer<typeof CompareCitiesOutputSchema>;

export async function compareCities(input: CompareCitiesInput): Promise<CompareCitiesOutput> {
  return compareCitiesFlow(input);
}

// Helper function to generate flight URLs
function generateFlightUrls(originCity: string, destinationCity: string) {
  const googleFlightsUrl = `https://www.google.com/flights?q=flights+from+${encodeURIComponent(originCity)}+to+${encodeURIComponent(destinationCity)}`;
  const skyscannerUrl = `https://www.skyscanner.com/transport/flights/${encodeURIComponent(originCity.substring(0, 4))}/${encodeURIComponent(destinationCity.substring(0, 4))}`;
  const kayakUrl = `https://www.kayak.com/flights/${encodeURIComponent(originCity)}-${encodeURIComponent(destinationCity)}`;
  
  return [
    { source: 'Google Flights', url: googleFlightsUrl },
    { source: 'Skyscanner', url: skyscannerUrl },
    { source: 'Kayak', url: kayakUrl },
  ];
}

// Helper function to format city comparison data for the prompt
function formatCityComparisonForPrompt(input: CompareCitiesInput): string {
  const cityAFirstDay = input.cityA.dailyForecast[0];
  const cityBFirstDay = input.cityB.dailyForecast[0];
  
  const cityADailyText = input.cityA.dailyForecast
    .map(d => `- ${d.day}: High ${d.highTemperature}°C, Low ${d.lowTemperature}°C, ${d.weatherConditions}`)
    .join('\n');
  
  const cityBDailyText = input.cityB.dailyForecast
    .map(d => `- ${d.day}: High ${d.highTemperature}°C, Low ${d.lowTemperature}°C, ${d.weatherConditions}`)
    .join('\n');
  
  return `You are a helpful and enthusiastic travel assistant. A user wants to know if traveling from ${input.cityA.name} to ${input.cityB.name} is a good idea based on the weather.

Here is the weather for ${input.cityA.name}:
- Current: ${input.cityA.temperature}°C, ${input.cityA.weatherConditions}.
- Forecast: The week will see highs around ${cityAFirstDay?.highTemperature || input.cityA.dailyForecast[0]?.highTemperature}°C and lows around ${cityAFirstDay?.lowTemperature || input.cityA.dailyForecast[0]?.lowTemperature}°C.

7-Day Forecast for ${input.cityA.name}:
${cityADailyText}

Here is the weather for ${input.cityB.name}:
- Current: ${input.cityB.temperature}°C, ${input.cityB.weatherConditions}.
- Forecast: The week will see highs around ${cityBFirstDay?.highTemperature || input.cityB.dailyForecast[0]?.highTemperature}°C and lows around ${cityBFirstDay?.lowTemperature || input.cityB.dailyForecast[0]?.lowTemperature}°C.

7-Day Forecast for ${input.cityB.name}:
${cityBDailyText}

Based on this comparison, provide a detailed and friendly recommendation of at least a few sentences. Be creative and give the user a real sense of the travel choice. For example, "It looks like a fantastic time to escape the gloomy rain in ${input.cityA.name} for some brilliant sunshine in ${input.cityB.name}! The weather is much warmer and you'll be able to enjoy all the outdoor sights."`;
}

const CompareCitiesOutputSchemaWithoutFlights = z.object({
  recommendation: z.string().describe('A detailed, helpful, and friendly recommendation on whether it is a good idea to travel. It should be at least 3 sentences long and use markdown for formatting.'),
});

// Simplified input schema for the prompt (just takes a formatted string)
const CityComparisonPromptInputSchema = z.object({
  comparisonText: z.string().describe('Formatted city comparison data as a text string'),
});

const compareCitiesPrompt = ai.definePrompt({
  name: 'compareCitiesPrompt',
  input: { schema: CityComparisonPromptInputSchema },
  output: { schema: CompareCitiesOutputSchemaWithoutFlights },
  model: googleAI.model('gemini-2.0-flash'),


  config: {
    maxOutputTokens: 2048,
  },
  prompt: `
{{comparisonText}}

Return ONLY this JSON:

{
  "recommendation": "<your recommendation in 3+ markdown sentences>"
}
  `,
});

const compareCitiesFlow = ai.defineFlow(
  {
    name: 'compareCitiesFlow',
    inputSchema: CompareCitiesInputSchema,
    outputSchema: CompareCitiesOutputSchema,
  },
  async input => {
    try {
      // Check API key
      if (!GOOGLE_AI_API_KEY) {
        console.error('[compareCitiesFlow] GOOGLE_AI_API_KEY is not configured');
        throw new Error('GOOGLE_AI_API_KEY is not configured');
      }
      
      console.log('[compareCitiesFlow] Starting - City A:', input.cityA.name, 'City B:', input.cityB.name);
      
      // Format the city comparison data as text
      const comparisonText = formatCityComparisonForPrompt(input);
      console.log('[compareCitiesFlow] Formatted text (first 200 chars):', comparisonText.substring(0, 200));
      
      // Call the prompt with formatted text - exactly like weather summary
      console.log('[compareCitiesFlow] Calling prompt...');
      const promptResult = await compareCitiesPrompt({
        comparisonText: comparisonText,
      });
      
      console.log('[compareCitiesFlow] Prompt completed. Result structure:', {
        hasOutput: !!promptResult?.output,
        hasRecommendation: !!promptResult?.output?.recommendation,
        keys: Object.keys(promptResult || {}),
      });
      
      // Generate flight URLs
      const flightInfo = generateFlightUrls(input.cityA.name, input.cityB.name);
      
      // Extract recommendation - try same pattern as weather summary
      if (promptResult?.output?.recommendation) {
        console.log('[compareCitiesFlow] Success - got recommendation from output.recommendation');
        return {
          recommendation: promptResult.output.recommendation,
          flightInfo: flightInfo,
        };
      }
      
      // Fallback check
      console.error('[compareCitiesFlow] No recommendation in expected location. Full result:', JSON.stringify(promptResult, null, 2));
      throw new Error('No recommendation in prompt result');
    } catch (error) {
      console.error('[compareCitiesFlow] ERROR:', error);
      if (error instanceof Error) {
        console.error('[compareCitiesFlow] Error details:', {
          message: error.message,
          name: error.name,
          stack: error.stack?.split('\n').slice(0, 5).join('\n'),
        });
      }
      
      // Return fallback with flight info
      return {
        recommendation: "I'm sorry, but I was unable to generate a travel recommendation at this time. Please try again later.",
        flightInfo: generateFlightUrls(input.cityA.name, input.cityB.name),
      };
    }
  }
);
