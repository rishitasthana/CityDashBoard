
"use server";

import { generateWeatherSummary, type GenerateWeatherSummaryInput } from '@/ai/flows/generate-weather-summary';
import { compareCities, type CompareCitiesInput, type CompareCitiesOutput } from '@/ai/flows/compare-cities-flow';
import { PLACES_API_KEY, GOOGLE_AI_API_KEY } from '@/lib/config';

export async function getSummary(input: GenerateWeatherSummaryInput): Promise<string> {
  try {
    // Check if API key is configured
    if (!GOOGLE_AI_API_KEY) {
      console.error("GOOGLE_AI_API_KEY is not configured");
      return "AI API key is not configured. Please set GOOGLE_AI_API_KEY in your environment variables or config file.";
    }
    
    const result = await generateWeatherSummary(input);
    
    if (!result || !result.summary) {
      console.error("No summary returned from generateWeatherSummary");
      return "I'm sorry, but I was unable to generate a weather summary at this time. Please try again later.";
    }
    
    return result.summary;
  } catch (error) {
    console.error("Error generating weather summary:", error);
    // Log more details about the error
    if (error instanceof Error) {
      console.error("Error message:", error.message);
      console.error("Error stack:", error.stack);
    }
    return "I'm sorry, but I was unable to generate a weather summary at this time. Please try again later.";
  }
}

export async function getTravelRecommendation(input: CompareCitiesInput): Promise<CompareCitiesOutput> {
  try {
    // Check if API key is configured
    if (!GOOGLE_AI_API_KEY) {
      console.error("GOOGLE_AI_API_KEY is not configured");
      return {
        recommendation: "AI API key is not configured. Please set GOOGLE_AI_API_KEY in your environment variables or config file.",
        flightInfo: [],
      };
    }
    
    const result = await compareCities(input);
    
    if (!result || !result.recommendation) {
      console.error("No recommendation returned from compareCities");
      return {
        recommendation: "I'm sorry, but I was unable to generate a travel recommendation at this time. Please try again later.",
        flightInfo: result?.flightInfo || [],
      };
    }
    
    return result;
  } catch (error) {
    console.error("Error generating travel recommendation:", error);
    // Log more details about the error
    if (error instanceof Error) {
      console.error("Error message:", error.message);
      console.error("Error stack:", error.stack);
    }
    return {
        recommendation: "I'm sorry, but I was unable to generate a travel recommendation at this time. Please try again later.",
        flightInfo: [],
    };
  }
}


export async function getPlacePredictions(input: string) {
  if (!PLACES_API_KEY) {
    console.error('Places API key is not configured.');
    return [];
  }

  const url = `https://maps.googleapis.com/maps/api/place/autocomplete/json?input=${input}&types=(cities)&key=${PLACES_API_KEY}`;

  try {
    const response = await fetch(url);
    const data = await response.json();
    if (data.status !== 'OK') {
      console.error('Places API Error:', data.error_message || data.status);
      return [];
    }
    return data.predictions.map((p: any) => ({
        id: p.place_id,
        name: p.description,
    }));
  } catch (error) {
    console.error('Failed to fetch place predictions:', error);
    return [];
  }
}
