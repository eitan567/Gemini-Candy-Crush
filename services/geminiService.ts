import { GoogleGenAI, Type, Schema } from "@google/genai";
import { LevelConfig } from "../types";

// The API key must be obtained exclusively from the environment variable process.env.API_KEY.
const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

const levelSchema: Schema = {
  type: Type.OBJECT,
  properties: {
    layout: {
      type: Type.ARRAY,
      description: "An 8x8 grid representing the board. Use numbers 0-5 for candy colors. Use -1 for empty spaces/blocks to create shapes.",
      items: {
        type: Type.ARRAY,
        items: {
          type: Type.INTEGER,
        },
      },
    },
    targetScore: {
      type: Type.INTEGER,
      description: "The target score to win the level.",
    },
    moves: {
      type: Type.INTEGER,
      description: "Number of moves allowed.",
    },
    description: {
      type: Type.STRING,
      description: "A short, fun name for this level layout.",
    },
  },
  required: ["layout", "targetScore", "moves", "description"],
};

export const generateLevel = async (prompt: string): Promise<LevelConfig> => {
  try {
    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: `Generate a match-3 game level based on this request: "${prompt}". 
      The grid must be exactly 8x8. 
      Use -1 sparingly to create interesting board shapes (like a donut, or 'L' shape) if requested, otherwise use 0-5. 
      Ensure the layout doesn't have initial matches.`,
      config: {
        responseMimeType: "application/json",
        responseSchema: levelSchema,
        systemInstruction: "You are a senior game designer for a Candy Crush style game.",
      },
    });

    if (response.text) {
      return JSON.parse(response.text) as LevelConfig;
    }
    throw new Error("No data returned from AI");
  } catch (error) {
    console.error("Gemini Level Generation Error:", error);
    // Fallback level if AI fails
    return createDefaultLevel();
  }
};

export const createDefaultLevel = (): LevelConfig => {
  const grid: number[][] = [];
  for (let r = 0; r < 8; r++) {
    const row: number[] = [];
    for (let c = 0; c < 8; c++) {
      row.push(Math.floor(Math.random() * 6));
    }
    grid.push(row);
  }
  return {
    layout: grid,
    targetScore: 2000,
    moves: 20,
    description: "Classic Random",
  };
};