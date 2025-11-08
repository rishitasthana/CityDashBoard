'use server';

/**
 * @fileOverview Summarizes the weather forecast into a concise, human-readable paragraph.
 *
 * - generateWeatherSummary - A function that generates the weather summary.
 * - GenerateWeatherSummaryInput - The input type for the generateWeatherSummary function.
 * - GenerateWeatherSummaryOutput - The return type for the generateWeatherSummary function.
 */

import {ai} from '@/ai/genkit';
import {googleAI} from '@genkit-ai/google-genai';
import {z} from 'genkit';

const GenerateWeatherSummaryInputSchema = z.object({
  temperature: z.number().describe('The current temperature in Celsius.'),
  humidity: z.number().describe('The current humidity percentage.'),
  windSpeed: z.number().describe('The current wind speed in kilometers per hour.'),
  weatherConditions: z.string().describe('A description of the current weather conditions, e.g., sunny, cloudy, rainy.'),
  hourlyForecast: z.array(z.object({
    time: z.string().describe('The time of the forecast.'),
    temperature: z.number().describe('The temperature in Celsius.'),
    weatherConditions: z.string().describe('A description of the weather conditions, e.g., sunny, cloudy, rainy.'),
  })).describe('An array of hourly forecasts for the next 24 hours.'),
  dailyForecast: z.array(z.object({
    day: z.string().describe('The day of the forecast.'),
    highTemperature: z.number().describe('The high temperature in Celsius.'),
    lowTemperature: z.number().describe('The low temperature in Celsius.'),
    weatherConditions: z.string().describe('A description of the weather conditions, e.g., sunny, cloudy, rainy.'),
  })).describe('An array of daily forecasts for the next 7 days.'),
  weatherAlerts: z.array(z.string()).optional().describe('An optional array of weather alerts.'),
});
export type GenerateWeatherSummaryInput = z.infer<typeof GenerateWeatherSummaryInputSchema>;

const GenerateWeatherSummaryOutputSchema = z.object({
  summary: z.string().describe('A concise, well-formatted summary of the weather forecast using markdown for structure (headings, lists).'),
});
export type GenerateWeatherSummaryOutput = z.infer<typeof GenerateWeatherSummaryOutputSchema>;

export async function generateWeatherSummary(input: GenerateWeatherSummaryInput): Promise<GenerateWeatherSummaryOutput> {
  return generateWeatherSummaryFlow(input);
}

// Helper function to format weather data for the prompt
function formatWeatherDataForPrompt(input: GenerateWeatherSummaryInput): string {
  const hourlyText = input.hourlyForecast
    .slice(0, 24)
    .map(h => `- ${h.time}: ${h.temperature}°C, ${h.weatherConditions}`)
    .join('\n');
  
  const dailyText = input.dailyForecast
    .map(d => `- ${d.day}: High ${d.highTemperature}°C, Low ${d.lowTemperature}°C, ${d.weatherConditions}`)
    .join('\n');
  
  const alertsText = input.weatherAlerts && input.weatherAlerts.length > 0
    ? `\n\nWeather Alerts:\n${input.weatherAlerts.map(a => `- ${a}`).join('\n')}`
    : '';
  
  return `Generate a weather summary based on the following data. Format the output using markdown with headings for "Now", "Next 24 Hours", and "Next 7 Days". Use bullet points for key details.

Current Conditions:
- Temperature: ${input.temperature}°C
- Humidity: ${input.humidity}%
- Wind: ${input.windSpeed} km/h
- Conditions: ${input.weatherConditions}

Hourly Forecast:
${hourlyText}

Daily Forecast:
${dailyText}${alertsText}

Your summary should be clear, concise, and easy to read.`;
}

// Simplified input schema for the prompt (just takes a formatted string)
const WeatherSummaryPromptInputSchema = z.object({
  weatherDataText: z.string().describe('Formatted weather data as a text string'),
});

const generateWeatherSummaryPrompt = ai.definePrompt({
  name: 'generateWeatherSummaryPrompt',
  input: {schema: WeatherSummaryPromptInputSchema},
  output: {schema: GenerateWeatherSummaryOutputSchema},
  model: googleAI.model('gemini-1.5-flash'),
  config: {
    maxOutputTokens: 2048,
  },
  prompt: `{{weatherDataText}}`,
});

const generateWeatherSummaryFlow = ai.defineFlow(
  {
    name: 'generateWeatherSummaryFlow',
    inputSchema: GenerateWeatherSummaryInputSchema,
    outputSchema: GenerateWeatherSummaryOutputSchema,
  },
  async input => {
    try {
      // Format the weather data as text
      const weatherDataText = formatWeatherDataForPrompt(input);
      
      // Call the prompt with formatted text
      const promptResult = await generateWeatherSummaryPrompt({
        weatherDataText: weatherDataText,
      });
      
      if (promptResult.output?.summary) {
        return {
          summary: promptResult.output.summary,
        };
      }
      
      // Fallback if output is missing
      throw new Error('No summary in prompt result');
    } catch (error) {
      console.error('Error in generateWeatherSummaryFlow:', error);
      // Log the full error for debugging
      if (error instanceof Error) {
        console.error('Error message:', error.message);
        console.error('Error stack:', error.stack);
      }
      
      // Return a basic fallback summary
      const dailyForecastText = input.dailyForecast
        .slice(0, 3)
        .map(d => `${d.day}: ${d.highTemperature}°C / ${d.lowTemperature}°C, ${d.weatherConditions}`)
        .join(', ');
      
      return {
        summary: `## Now\n\nCurrent conditions: ${input.temperature}°C, ${input.weatherConditions}. Humidity: ${input.humidity}%, Wind: ${input.windSpeed} km/h.\n\n## Next 7 Days\n\n${dailyForecastText}`,
      };
    }
  }
);
