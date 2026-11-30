import { useState, useEffect } from "react";

type Health = { status: string };

export default function HealthStatus() {
  const [data, setData] = useState<Health | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  useEffect(() => {
    const controller = new AbortController();

    async function checkHealth() {
      try {
        const response = await fetch("/api/health", {
          signal: controller.signal,
        });

        if (!response.ok) {
          throw new Error(`HTTP error! status: ${response.status}`);
        }

        const result: Health = await response.json();
        setData(result);
      } catch (e) {
        if (!controller.signal.aborted) {
          setError(e instanceof Error ? e : new Error(String(e)));
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    checkHealth();

    return () => controller.abort();
  }, []);

  if (loading) return <p>Comprobando API...</p>;
  if (error) return <p>Error: {error.message}</p>;
  if (!data) return null;

  return <p>API: {data.status}</p>;
}
