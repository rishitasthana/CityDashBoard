"use client"

import React, { useState, useTransition } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Sparkles, LoaderCircle } from 'lucide-react';
import type { WeatherData } from '@/lib/types';
import { getSummary } from '@/app/actions';

interface WeatherSummaryProps {
  weatherData: WeatherData;
}

const WeatherSummary: React.FC<WeatherSummaryProps> = ({ weatherData }) => {
  const [summary, setSummary] = useState<string>('');
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string>('');

  const handleGenerateSummary = () => {
    setError(''); // Clear previous errors
    startTransition(async () => {
      try {
        const result = await getSummary({
          temperature: weatherData.current.temperature,
          humidity: weatherData.current.humidity,
          windSpeed: weatherData.current.windSpeed,
          weatherConditions: weatherData.current.weatherConditions,
          hourlyForecast: weatherData.hourlyForecast,
          dailyForecast: weatherData.dailyForecast,
          weatherAlerts: weatherData.weatherAlerts,
        });
        
        // Check if result is an error message
        if (result.includes("I'm sorry") || result.includes("unable to generate") || result.includes("not configured")) {
          setError(result);
          setSummary('');
          return;
        }
        
        // Simple markdown to HTML conversion
        const formattedResult = result
          .replace(/## (.*)/g, '<h3 class="font-semibold text-base mt-3 mb-1">$1</h3>')
          .replace(/### (.*)/g, '<h4 class="font-semibold text-sm mt-2 mb-1">$1</h4>')
          .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
          .replace(/\* (.*)/gm, '<li class="ml-4 list-disc">$1</li>')
          .replace(/^- (.*)/gm, '<li class="ml-4 list-disc">$1</li>')
          .replace(/(\r\n|\n|\r)/gm, '<br>')
          .replace(/<br><li/g, '<li'); // Fix extra breaks before list items
        setSummary(formattedResult);
      } catch (err) {
        const errorMessage = err instanceof Error ? err.message : 'An unexpected error occurred';
        setError(`Error: ${errorMessage}`);
        setSummary('');
      }
    });
  };

  return (
    <Card className="transition-all duration-200 ease-in-out hover:scale-105 hover:shadow-lg hover:shadow-primary/30 cursor-pointer">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base font-semibold">
          <Sparkles className="h-5 w-5 text-muted-foreground" />
          AI Weather Summary
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {error ? (
          <div className="p-3 bg-destructive/10 border border-destructive/20 rounded-md">
            <p className="text-sm text-destructive">{error}</p>
          </div>
        ) : summary ? (
          <div 
            className="prose prose-sm text-muted-foreground max-w-none"
            dangerouslySetInnerHTML={{ __html: summary }}
          />
        ) : (
          <p className="text-sm text-muted-foreground">
            Click the button to generate a concise, AI-powered summary of the weather forecast.
          </p>
        )}
        <Button onClick={handleGenerateSummary} disabled={isPending} className="w-full">
          {isPending ? (
            <LoaderCircle className="mr-2 h-4 w-4 animate-spin" />
          ) : (
            <Sparkles className="mr-2 h-4 w-4" />
          )}
          {isPending ? 'Generating...' : 'Generate Summary'}
        </Button>
      </CardContent>
    </Card>
  );
};

export default WeatherSummary;
