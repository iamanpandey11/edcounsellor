import { useQuery } from "@tanstack/react-query";

export const useAIModels = () => useQuery({
  queryKey: ["ai-models"],
  queryFn: async () => {
    const response = await fetch("/api/ai/get-models");
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "Failed to fetch OpenAI models");
    return data;
  },
});
