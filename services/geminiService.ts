
import { GoogleGenAI, Type } from "@google/genai";
import { WardrobeItem, Category, Tags, OutfitSuggestion } from "../types";

// Always initialize the GoogleGenAI client using the API_KEY from process.env
const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

/**
 * Uses Gemini 2.5 Flash Image to remove the background of a clothing item
 * and replace it with a clean, solid white background.
 */
export async function removeBackground(base64Data: string): Promise<string> {
  const rawBase64 = base64Data.includes(',') ? base64Data.split(',')[1] : base64Data;
  
  const response = await ai.models.generateContent({
    model: 'gemini-2.5-flash-image',
    contents: {
      parts: [
        {
          inlineData: {
            data: rawBase64,
            mimeType: 'image/jpeg',
          },
        },
        {
          text: 'Remove the background of this image and replace it with a solid, pure white background. Keep only the main clothing item. Ensure the item itself is not altered.',
        },
      ],
    },
  });

  for (const part of response.candidates[0].content.parts) {
    if (part.inlineData) {
      return `data:image/png;base64,${part.inlineData.data}`;
    }
  }
  return base64Data;
}

/**
 * Isolates a specific item from a photo containing multiple items.
 */
export async function isolateItem(base64Data: string, itemDescription: string): Promise<string> {
  const rawBase64 = base64Data.includes(',') ? base64Data.split(',')[1] : base64Data;
  
  const response = await ai.models.generateContent({
    model: 'gemini-2.5-flash-image',
    contents: {
      parts: [
        {
          inlineData: {
            data: rawBase64,
            mimeType: 'image/jpeg',
          },
        },
        {
          text: `Extract the following item from this image: "${itemDescription}". Remove everything else from the image (background, person, other clothes) and replace it with a solid, pure white background. Focus precisely on isolating ONLY the "${itemDescription}".`,
        },
      ],
    },
  });

  for (const part of response.candidates[0].content.parts) {
    if (part.inlineData) {
      return `data:image/png;base64,${part.inlineData.data}`;
    }
  }
  return base64Data;
}

/**
 * Detects multiple items in a single image.
 */
export async function detectItems(base64Data: string): Promise<Array<{ name: string; category: Category; tags: Tags; description: string }>> {
  const rawBase64 = base64Data.includes(',') ? base64Data.split(',')[1] : base64Data;
  
  const response = await ai.models.generateContent({
    model: 'gemini-3-flash-preview',
    contents: {
      parts: [
        { inlineData: { data: rawBase64, mimeType: 'image/jpeg' } },
        { text: "Identify all individual clothing items, shoes, and accessories in this photo. For each item, provide a fashionable name, category (Tops, Bottoms, Outerwear, Shoes, Accessories, Other), a clear description to help isolate it later, and style tags (color, season, material, style, niche, occasions, weather)." }
      ]
    },
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            name: { type: Type.STRING },
            category: { type: Type.STRING, enum: Object.values(Category) },
            description: { type: Type.STRING, description: "Detailed description of the item to help an image model extract it (e.g., 'the red silk floral blouse with ruffled sleeves')." },
            tags: {
              type: Type.OBJECT,
              properties: {
                color: { type: Type.STRING },
                season: { type: Type.STRING },
                material: { type: Type.STRING },
                style: { type: Type.STRING },
                niche: { type: Type.STRING },
                occasions: { type: Type.STRING },
                weather: { type: Type.STRING }
              }
            }
          },
          required: ["name", "category", "description", "tags"]
        }
      }
    }
  });

  return JSON.parse(response.text || '[]');
}

export async function analyzeImage(base64Data: string): Promise<{ name: string; category: Category; tags: Tags }> {
  const rawBase64 = base64Data.includes(',') ? base64Data.split(',')[1] : base64Data;
  
  const response = await ai.models.generateContent({
    model: 'gemini-3-flash-preview',
    contents: {
      parts: [
        { inlineData: { data: rawBase64, mimeType: 'image/jpeg' } },
        { text: "Analyze this clothing item. Provide a short, fashionable name, categorize it (Tops, Bottoms, Outerwear, Shoes, Accessories, Other), and suggest tags for: color, season, material, style, style niche, suitable occasions, and ideal weather." }
      ]
    },
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          name: { type: Type.STRING },
          category: { type: Type.STRING, enum: Object.values(Category) },
          tags: {
            type: Type.OBJECT,
            properties: {
              color: { type: Type.STRING },
              season: { type: Type.STRING },
              material: { type: Type.STRING },
              style: { type: Type.STRING },
              niche: { type: Type.STRING },
              occasions: { type: Type.STRING },
              weather: { type: Type.STRING }
            }
          }
        },
        required: ["name", "category", "tags"]
      }
    }
  });

  return JSON.parse(response.text || '{}');
}

export async function suggestOutfit(wardrobe: WardrobeItem[], occasion: string): Promise<OutfitSuggestion> {
  const availableItems = wardrobe.filter(item => item.isAvailable);
  
  const itemsContext = availableItems.map(item => ({
    id: item.id,
    name: item.name,
    category: item.category,
    tags: item.tags
  }));

  const prompt = `
    I have a digital wardrobe with these items:
    ${JSON.stringify(itemsContext, null, 2)}

    Suggest the best outfit for: "${occasion}".
    Include itemIds, niche, stylish explanation, and style tips.
  `;

  const response = await ai.models.generateContent({
    model: 'gemini-3-pro-preview',
    contents: { parts: [{ text: prompt }] },
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          itemIds: { 
            type: Type.ARRAY, 
            items: { type: Type.STRING } 
          },
          niche: { type: Type.STRING },
          explanation: { type: Type.STRING },
          styleTips: { type: Type.STRING }
        },
        required: ["itemIds", "niche", "explanation", "styleTips"]
      }
    }
  });

  const data = JSON.parse(response.text || '{}');
  return {
    occasion,
    niche: data.niche || 'General',
    itemIds: data.itemIds || [],
    explanation: data.explanation || '',
    styleTips: data.styleTips || ''
  };
}

export async function suggestOutfitByColor(wardrobe: WardrobeItem[], primaryColor: string): Promise<OutfitSuggestion> {
  const availableItems = wardrobe.filter(item => item.isAvailable);
  
  const itemsContext = availableItems.map(item => ({
    id: item.id,
    name: item.name,
    category: item.category,
    tags: item.tags
  }));

  const prompt = `
    I have a digital wardrobe with these items:
    ${JSON.stringify(itemsContext, null, 2)}

    Create a coordinated outfit centered around the color: "${primaryColor}".
    The primary goal is color coordination and visual harmony. 
    It can be monochromatic, complementary, or analogous.
    Return the suggestion with the occasion labeled as "Color Focus: ${primaryColor}".
    Include itemIds, niche, stylish explanation of the color theory used, and style tips.
  `;

  const response = await ai.models.generateContent({
    model: 'gemini-3-pro-preview',
    contents: { parts: [{ text: prompt }] },
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          itemIds: { 
            type: Type.ARRAY, 
            items: { type: Type.STRING } 
          },
          niche: { type: Type.STRING },
          explanation: { type: Type.STRING },
          styleTips: { type: Type.STRING }
        },
        required: ["itemIds", "niche", "explanation", "styleTips"]
      }
    }
  });

  const data = JSON.parse(response.text || '{}');
  return {
    occasion: `Color Focus: ${primaryColor}`,
    niche: data.niche || 'Color Study',
    itemIds: data.itemIds || [],
    explanation: data.explanation || '',
    styleTips: data.styleTips || ''
  };
}
