
export enum Category {
  TOPS = 'Tops',
  BOTTOMS = 'Bottoms',
  OUTERWEAR = 'Outerwear',
  SHOES = 'Shoes',
  ACCESSORIES = 'Accessories',
  OTHER = 'Other'
}

export interface Tags {
  color?: string;
  season?: string;
  material?: string;
  style?: string;
  niche?: string;
  occasions?: string;
  weather?: string;
}

export interface WardrobeItem {
  id: string;
  name: string;
  category: Category;
  imageUrl: string;
  createdAt: number;
  tags: Tags;
  isAvailable: boolean;
  price?: number;
}

export interface OutfitSuggestion {
  occasion: string;
  itemIds: string[];
  explanation: string;
  styleTips: string;
  niche: string;
}

export interface SavedOutfit extends OutfitSuggestion {
  id: string;
  createdAt: number;
  rating: number;
}
