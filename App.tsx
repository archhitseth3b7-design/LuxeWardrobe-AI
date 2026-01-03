
import React, { useState, useEffect, useMemo } from 'react';
import { 
  Plus, 
  Trash2, 
  Sparkles, 
  Shirt, 
  LayoutGrid, 
  Loader2, 
  Camera, 
  ChevronRight,
  Info,
  Filter,
  X,
  Edit3,
  Check,
  Heart,
  Bookmark,
  Calendar,
  CheckCircle2,
  Circle,
  CloudSun,
  MapPin,
  Tag,
  ToggleLeft,
  ToggleRight,
  Watch,
  Gem,
  Layers,
  DollarSign,
  Wallet,
  Scissors,
  Palette,
  Star,
  ArrowUpDown,
  Footprints,
  Wand2,
  RefreshCw,
  Files,
  Pipette,
  Share2,
  CheckCircle
} from 'lucide-react';
import { Category, WardrobeItem, OutfitSuggestion, Tags, SavedOutfit } from './types';
import { analyzeImage, suggestOutfit, removeBackground, detectItems, isolateItem, suggestOutfitByColor } from './services/geminiService';

// --- Constants ---

const PREDEFINED_COLORS = [
  { name: 'Pure White', hex: '#FFFFFF' },
  { name: 'Midnight Black', hex: '#000000' },
  { name: 'Classic Navy', hex: '#000080' },
  { name: 'Soft Beige', hex: '#F5F5DC' },
  { name: 'Emerald Green', hex: '#064E3B' },
  { name: 'Rich Burgundy', hex: '#800020' },
  { name: 'Heather Gray', hex: '#808080' },
  { name: 'Warm Camel', hex: '#C19A6B' },
  { name: 'Dusty Rose', hex: '#DCAE96' },
  { name: 'Sage Green', hex: '#9C9F84' },
];

// --- Sub-components ---

const LoadingOverlay: React.FC<{ message: string }> = ({ message }) => (
  <div className="fixed inset-0 bg-emerald-950/40 backdrop-blur-sm z-[100] flex flex-col items-center justify-center text-white p-4">
    <div className="bg-white p-8 rounded-3xl border border-emerald-100 flex flex-col items-center text-center max-w-sm shadow-2xl">
      <Loader2 className="w-12 h-12 animate-spin mb-4 text-emerald-600" />
      <p className="text-xl font-medium leading-tight text-emerald-900">{message}</p>
    </div>
  </div>
);

const TagBadge: React.FC<{ label: string; value?: string | number; colorClass?: string; icon?: React.ReactNode }> = ({ label, value, colorClass = "bg-emerald-50 text-emerald-700", icon }) => (
  value !== undefined && value !== '' ? (
    <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold whitespace-nowrap flex items-center gap-1 ${colorClass}`}>
      {icon && <span className="w-2.5 h-2.5">{icon}</span>}
      <span className="opacity-70">{label}:</span> {value}
    </span>
  ) : null
);

const ColorPicker: React.FC<{ 
  currentColor: string; 
  onSelect: (color: string) => void 
}> = ({ currentColor, onSelect }) => {
  const [customHex, setCustomHex] = useState('');

  const handleHexChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    setCustomHex(val);
    if (/^#[0-9A-F]{6}$/i.test(val)) {
      onSelect(val);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        {PREDEFINED_COLORS.map((color) => (
          <button
            key={color.hex}
            type="button"
            onClick={() => onSelect(color.hex)}
            className={`w-8 h-8 rounded-full border-2 transition-all hover:scale-110 relative ${
              currentColor.toLowerCase() === color.hex.toLowerCase() 
              ? 'border-emerald-600 shadow-lg' 
              : 'border-transparent shadow-sm'
            }`}
            style={{ backgroundColor: color.hex }}
            title={color.name}
          >
            {currentColor.toLowerCase() === color.hex.toLowerCase() && (
              <div className="absolute inset-0 flex items-center justify-center">
                <Check className={`w-4 h-4 ${color.hex === '#FFFFFF' ? 'text-black' : 'text-white'}`} />
              </div>
            )}
          </button>
        ))}
      </div>
      <div className="flex items-center gap-3">
        <div className="relative flex-1">
          <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-sm font-bold">#</span>
          <input
            type="text"
            value={customHex.replace('#', '')}
            onChange={handleHexChange}
            placeholder="HEX CODE"
            className="w-full bg-emerald-50/30 border border-emerald-100 pl-7 pr-3 py-2 rounded-xl text-xs font-bold uppercase tracking-widest focus:ring-2 focus:ring-emerald-600 outline-none transition-all"
          />
        </div>
        <div 
          className="w-10 h-10 rounded-xl border border-emerald-100 shadow-sm transition-colors"
          style={{ backgroundColor: currentColor }}
        />
      </div>
    </div>
  );
};

const StarRating: React.FC<{ 
  rating: number; 
  onRate?: (rating: number) => void;
  size?: number;
}> = ({ rating, onRate, size = 20 }) => {
  const [hoverRating, setHoverRating] = useState(0);

  return (
    <div className="flex items-center gap-1">
      {[1, 2, 3, 4, 5].map((star) => (
        <button
          key={star}
          type="button"
          onClick={() => onRate?.(star)}
          onMouseEnter={() => setHoverRating(star)}
          onMouseLeave={() => setHoverRating(0)}
          className={`transition-all ${onRate ? 'cursor-pointer active:scale-90' : 'cursor-default'}`}
          disabled={!onRate}
        >
          <Star 
            size={size}
            className={`transition-colors ${
              (hoverRating || rating) >= star 
              ? 'fill-emerald-600 text-emerald-600' 
              : 'text-emerald-200 fill-transparent'
            }`}
          />
        </button>
      ))}
    </div>
  );
};

const App: React.FC = () => {
  const [wardrobe, setWardrobe] = useState<WardrobeItem[]>([]);
  const [savedOutfits, setSavedOutfits] = useState<SavedOutfit[]>([]);
  const [activeTab, setActiveTab] = useState<'wardrobe' | 'outfits' | 'lookbook'>('wardrobe');
  const [wardrobeSubTab, setWardrobeSubTab] = useState<'all' | 'clothing' | 'accessories' | 'shoes'>('all');
  const [stylingMode, setStylingMode] = useState<'occasion' | 'color'>('occasion');
  const [stylingColor, setStylingColor] = useState('#064E3B');
  const [loading, setLoading] = useState(false);
  const [loadingMessage, setLoadingMessage] = useState('');
  const [suggestion, setSuggestion] = useState<OutfitSuggestion | null>(null);
  const [occasionInput, setOccasionInput] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<Category | 'All'>('All');
  const [activeLookbookNiche, setActiveLookbookNiche] = useState<string | 'All'>('All');
  const [lookbookSort, setLookbookSort] = useState<'date' | 'rating'>('date');
  
  // Advanced Filtering
  const [isFilterPanelOpen, setIsFilterPanelOpen] = useState(false);
  const [activeFilters, setActiveFilters] = useState<Partial<Tags>>({});
  const [showOnlyAvailable, setShowOnlyAvailable] = useState(false);
  
  // Item States
  const [editingItem, setEditingItem] = useState<WardrobeItem | null>(null);
  const [pendingReviewItems, setPendingReviewItems] = useState<WardrobeItem[]>([]);
  const [magicReviewItems, setMagicReviewItems] = useState<WardrobeItem[]>([]);
  
  // Niche Editing State
  const [editingNicheOutfitId, setEditingNicheOutfitId] = useState<string | null>(null);
  const [newNicheValue, setNewNicheValue] = useState('');

  useEffect(() => {
    const savedItems = localStorage.getItem('luxe_wardrobe');
    if (savedItems) {
      try {
        const parsed = JSON.parse(savedItems);
        const migrated = parsed.map((item: any) => ({
          ...item,
          isAvailable: item.isAvailable !== undefined ? item.isAvailable : true,
          price: item.price !== undefined ? item.price : undefined,
          tags: {
            ...item.tags,
            niche: item.tags.niche || '',
            occasions: item.tags.occasions || '',
            weather: item.tags.weather || ''
          }
        }));
        setWardrobe(migrated);
      } catch (e) {
        console.error("Failed to load wardrobe", e);
      }
    }
    const savedLookbook = localStorage.getItem('luxe_lookbook');
    if (savedLookbook) {
      try {
        const parsed = JSON.parse(savedLookbook);
        const migrated = parsed.map((outfit: any) => ({
          ...outfit,
          niche: outfit.niche || 'General',
          rating: outfit.rating || 0
        }));
        setSavedOutfits(migrated);
      } catch (e) {
        console.error("Failed to load lookbook", e);
      }
    }
  }, []);

  useEffect(() => {
    localStorage.setItem('luxe_wardrobe', JSON.stringify(wardrobe));
  }, [wardrobe]);

  useEffect(() => {
    localStorage.setItem('luxe_lookbook', JSON.stringify(savedOutfits));
  }, [savedOutfits]);

  const handleFileUpload = async (event: React.ChangeEvent<HTMLInputElement>, isMagic: boolean = false) => {
    const files = event.target.files;
    if (!files || files.length === 0) return;

    setLoading(true);
    const fileArray = Array.from(files);
    
    try {
      if (isMagic) {
        setLoadingMessage(`Magic in progress: Processing ${fileArray.length} photos...`);
        const allIsolatedItems: WardrobeItem[] = [];
        
        for (let i = 0; i < fileArray.length; i++) {
          const file = fileArray[i];
          const base64 = await fileToBase64(file);
          
          setLoadingMessage(`Photo ${i + 1}/${fileArray.length}: Deciphering look...`);
          const detections = await detectItems(base64);
          
          for (let j = 0; j < detections.length; j++) {
            setLoadingMessage(`Photo ${i + 1}/${fileArray.length}: Extracting piece ${j + 1}/${detections.length} (${detections[j].name})...`);
            const isolatedImage = await isolateItem(base64, detections[j].description);
            allIsolatedItems.push({
              id: crypto.randomUUID(),
              name: detections[j].name,
              category: detections[j].category,
              imageUrl: isolatedImage,
              createdAt: Date.now(),
              tags: detections[j].tags,
              isAvailable: true
            });
          }
        }
        setMagicReviewItems(prev => [...prev, ...allIsolatedItems]);
      } else {
        setLoadingMessage(`Processing ${fileArray.length} pieces...`);
        const allPendingItems: WardrobeItem[] = [];
        
        for (let i = 0; i < fileArray.length; i++) {
          const file = fileArray[i];
          const base64 = await fileToBase64(file);
          
          setLoadingMessage(`Piece ${i + 1}/${fileArray.length}: Studio cleaning...`);
          const cleanedImage = await removeBackground(base64);
          
          setLoadingMessage(`Piece ${i + 1}/${fileArray.length}: Style insights...`);
          const analysis = await analyzeImage(cleanedImage);
          
          allPendingItems.push({
            id: crypto.randomUUID(),
            name: analysis.name,
            category: analysis.category,
            imageUrl: cleanedImage,
            createdAt: Date.now(),
            tags: analysis.tags,
            isAvailable: true,
            price: undefined
          });
        }
        setPendingReviewItems(prev => [...prev, ...allPendingItems]);
      }
    } catch (error) {
      console.error("Upload error:", error);
      alert("Something went wrong with the AI models. Some items might not have been processed.");
    } finally {
      setLoading(false);
      event.target.value = '';
    }
  };

  const fileToBase64 = (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.readAsDataURL(file);
      reader.onload = () => resolve(reader.result as string);
      reader.onerror = error => reject(error);
    });
  };

  const savePendingReviewItems = () => {
    setWardrobe(prev => [...pendingReviewItems, ...prev]);
    setPendingReviewItems([]);
  };

  const saveMagicReviewItems = () => {
    setWardrobe(prev => [...magicReviewItems, ...prev]);
    setMagicReviewItems([]);
  };

  const removeItem = (id: string) => {
    setWardrobe(prev => prev.filter(item => item.id !== id));
  };

  const toggleAvailability = (id: string) => {
    setWardrobe(prev => prev.map(item => 
      item.id === id ? { ...item, isAvailable: !item.isAvailable } : item
    ));
  };

  const saveOutfit = () => {
    if (!suggestion) return;
    const newSavedOutfit: SavedOutfit = {
      ...suggestion,
      id: crypto.randomUUID(),
      createdAt: Date.now(),
      rating: 0
    };
    setSavedOutfits(prev => [newSavedOutfit, ...prev]);
    alert("Outfit saved to your Lookbook!");
  };

  const updateOutfitRating = (id: string, rating: number) => {
    setSavedOutfits(prev => prev.map(o => o.id === id ? { ...o, rating } : o));
  };

  const updateOutfitNiche = (id: string, niche: string) => {
    setSavedOutfits(prev => prev.map(o => o.id === id ? { ...o, niche } : o));
    setEditingNicheOutfitId(null);
  };

  const shareOutfit = async (outfit: SavedOutfit) => {
    const itemNames = outfit.itemIds.map(id => wardrobe.find(w => w.id === id)?.name).filter(Boolean).join(', ');
    const shareText = `Check out this outfit for "${outfit.occasion}"! \n\nAesthetic: ${outfit.niche}\n\nItems: ${itemNames}\n\nStylist Note: ${outfit.explanation}`;

    if (navigator.share) {
      try {
        await navigator.share({
          title: `My ${outfit.niche} Look`,
          text: shareText,
        });
      } catch (err) {
        console.error("Sharing failed", err);
      }
    } else {
      // Fallback: Copy to clipboard
      try {
        await navigator.clipboard.writeText(shareText);
        alert("Outfit description copied to clipboard!");
      } catch (err) {
        alert("Could not copy to clipboard.");
      }
    }
  };

  const removeSavedOutfit = (id: string) => {
    if (confirm("Remove this outfit from your Lookbook?")) {
      setSavedOutfits(prev => prev.filter(outfit => outfit.id !== id));
    }
  };

  const getOutfitSuggestion = async () => {
    if (stylingMode === 'occasion' && !occasionInput.trim()) {
      alert("Please enter an occasion!");
      return;
    }
    const availableCount = wardrobe.filter(i => i.isAvailable).length;
    if (availableCount < 2) {
      alert("You need at least a few available items to get better suggestions!");
      return;
    }

    setLoading(true);
    setLoadingMessage(stylingMode === 'occasion' ? `Styling you for "${occasionInput}"...` : `Coordinating look around ${stylingColor}...`);

    try {
      let result;
      if (stylingMode === 'occasion') {
        result = await suggestOutfit(wardrobe, occasionInput);
      } else {
        result = await suggestOutfitByColor(wardrobe, stylingColor);
      }
      setSuggestion(result);
    } catch (error) {
      console.error("Suggestion error:", error);
      alert("Styling failed. Our AI model might be busy.");
    } finally {
      setLoading(false);
    }
  };

  const availableTags = useMemo(() => {
    const tags = {
      color: new Set<string>(),
      season: new Set<string>(),
      material: new Set<string>(),
      style: new Set<string>(),
      niche: new Set<string>(),
      occasions: new Set<string>(),
      weather: new Set<string>()
    };
    wardrobe.forEach(item => {
      Object.keys(tags).forEach(key => {
        const val = item.tags[key as keyof Tags];
        if (val) tags[key as keyof Tags].add(val);
      });
    });
    return {
      color: Array.from(tags.color).sort(),
      season: Array.from(tags.season).sort(),
      material: Array.from(tags.material).sort(),
      style: Array.from(tags.style).sort(),
      niche: Array.from(tags.niche).sort(),
      occasions: Array.from(tags.occasions).sort(),
      weather: Array.from(tags.weather).sort()
    };
  }, [wardrobe]);

  const totalValue = useMemo(() => {
    return wardrobe.reduce((acc, item) => acc + (item.price || 0), 0);
  }, [wardrobe]);

  const lookbookNiches = useMemo(() => {
    const niches = new Set<string>();
    savedOutfits.forEach(o => niches.add(o.niche));
    return ['All', ...Array.from(niches).sort()];
  }, [savedOutfits]);

  const groupedSavedOutfits = useMemo(() => {
    const grouped: Record<string, SavedOutfit[]> = {};
    const sortedOutfits = [...savedOutfits].sort((a, b) => {
      if (lookbookSort === 'rating') return b.rating - a.rating || b.createdAt - a.createdAt;
      return b.createdAt - a.createdAt;
    });
    sortedOutfits.forEach(outfit => {
      const niche = outfit.niche || 'General';
      if (!grouped[niche]) grouped[niche] = [];
      grouped[niche].push(outfit);
    });
    return grouped;
  }, [savedOutfits, lookbookSort]);

  const toggleFilter = (key: keyof Tags, value: string) => {
    setActiveFilters(prev => {
      const next = { ...prev };
      if (next[key] === value) {
        delete next[key];
      } else {
        next[key] = value;
      }
      return next;
    });
  };

  const filteredWardrobe = useMemo(() => {
    return wardrobe.filter(item => {
      if (wardrobeSubTab === 'clothing') {
        if ([Category.ACCESSORIES, Category.SHOES].includes(item.category)) return false;
      } else if (wardrobeSubTab === 'accessories') {
        if (item.category !== Category.ACCESSORIES) return false;
      } else if (wardrobeSubTab === 'shoes') {
        if (item.category !== Category.SHOES) return false;
      }
      if (selectedCategory !== 'All' && item.category !== selectedCategory) return false;
      if (showOnlyAvailable && !item.isAvailable) return false;
      return Object.entries(activeFilters).every(([key, value]) => item.tags[key as keyof Tags] === value);
    });
  }, [wardrobe, selectedCategory, activeFilters, showOnlyAvailable, wardrobeSubTab]);

  const updateItemTags = (id: string, newTags: Tags, newPrice?: number) => {
    setWardrobe(prev => prev.map(item => item.id === id ? { ...item, tags: newTags, price: newPrice } : item));
    setEditingItem(null);
  };

  const clearFilters = () => {
    setActiveFilters({});
    setSelectedCategory('All');
    setShowOnlyAvailable(false);
  };

  return (
    <div className="min-h-screen pb-24 selection:bg-emerald-100 selection:text-emerald-900 bg-gradient-to-b from-emerald-50 via-emerald-50/50 to-white text-emerald-900">
      {loading && <LoadingOverlay message={loadingMessage} />}

      {/* Magic Review Modal */}
      {magicReviewItems.length > 0 && (
        <div className="fixed inset-0 bg-emerald-950/60 backdrop-blur-md z-[60] flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-4xl rounded-[3rem] p-8 shadow-2xl overflow-y-auto max-h-[90vh] animate-in zoom-in-95 duration-200 border border-emerald-50">
            <div className="flex justify-between items-center mb-8">
              <div className="flex items-center gap-3">
                <div className="p-3 bg-emerald-100 rounded-2xl text-emerald-600">
                  <Wand2 className="w-6 h-6" />
                </div>
                <div>
                  <h2 className="text-3xl font-serif text-emerald-900 leading-tight">Magic Review</h2>
                  <p className="text-emerald-600 font-medium text-sm">We've deciphered {magicReviewItems.length} pieces from your photos.</p>
                </div>
              </div>
              <button onClick={() => setMagicReviewItems([])} className="p-3 hover:bg-emerald-50 rounded-full text-emerald-900 transition-colors">
                <X className="w-6 h-6" />
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-10">
              {magicReviewItems.map((item, idx) => (
                <div key={item.id} className="flex gap-4 p-5 bg-emerald-50/30 rounded-[2rem] border border-emerald-100 items-center">
                  <div className="w-24 h-24 bg-white rounded-2xl p-2 border border-emerald-100 shadow-sm flex-shrink-0">
                    <img src={item.imageUrl} className="w-full h-full object-contain" alt="" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <input 
                      type="text" 
                      value={item.name}
                      onChange={(e) => {
                        const next = [...magicReviewItems];
                        next[idx].name = e.target.value;
                        setMagicReviewItems(next);
                      }}
                      className="text-lg font-bold bg-transparent border-b border-dashed border-emerald-200 focus:border-emerald-600 outline-none w-full mb-1 text-emerald-900"
                    />
                    <div className="flex flex-wrap gap-1">
                      <select 
                        value={item.category}
                        onChange={(e) => {
                          const next = [...magicReviewItems];
                          next[idx].category = e.target.value as Category;
                          setMagicReviewItems(next);
                        }}
                        className="px-2 py-0.5 rounded-full bg-emerald-100 text-[10px] font-bold text-emerald-700 uppercase outline-none"
                      >
                        {Object.values(Category).map(c => <option key={c} value={c}>{c}</option>)}
                      </select>
                      <span className="px-2 py-0.5 rounded-full bg-white border border-emerald-100 text-[10px] font-bold text-emerald-400">
                        {item.tags.color}
                      </span>
                    </div>
                  </div>
                  <button 
                    onClick={() => setMagicReviewItems(magicReviewItems.filter(mi => mi.id !== item.id))}
                    className="p-2 text-emerald-300 hover:text-red-500 transition-colors"
                  >
                    <Trash2 className="w-5 h-5" />
                  </button>
                </div>
              ))}
            </div>

            <button 
              onClick={saveMagicReviewItems}
              className="w-full bg-emerald-900 text-white py-5 rounded-[2rem] font-bold flex items-center justify-center gap-3 hover:bg-emerald-950 transition-all active:scale-95 shadow-2xl shadow-emerald-900/20 text-lg"
            >
              <Check className="w-6 h-6" /> Import All Pieces
            </button>
          </div>
        </div>
      )}

      {/* Batch Review Modal (Standard Upload) */}
      {pendingReviewItems.length > 0 && (
        <div className="fixed inset-0 bg-emerald-950/60 backdrop-blur-md z-[60] flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-4xl rounded-[3rem] p-8 shadow-2xl overflow-y-auto max-h-[90vh] animate-in zoom-in-95 duration-200 border border-emerald-50">
            <div className="flex justify-between items-center mb-8">
              <div className="flex items-center gap-3">
                <div className="p-3 bg-emerald-100 rounded-2xl text-emerald-600">
                  <Files className="w-6 h-6" />
                </div>
                <div>
                  <h2 className="text-3xl font-serif text-emerald-900 leading-tight">Batch Review</h2>
                  <p className="text-emerald-600 font-medium text-sm">Verify the details of your {pendingReviewItems.length} new pieces.</p>
                </div>
              </div>
              <button onClick={() => setPendingReviewItems([])} className="p-3 hover:bg-emerald-50 rounded-full text-emerald-900 transition-colors">
                <X className="w-6 h-6" />
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-10">
              {pendingReviewItems.map((item, idx) => (
                <div key={item.id} className="p-6 bg-emerald-50/30 rounded-[2.5rem] border border-emerald-100 flex flex-col gap-6 relative">
                  <button 
                    onClick={() => setPendingReviewItems(pendingReviewItems.filter(p => p.id !== item.id))}
                    className="absolute top-4 right-4 p-2 text-emerald-300 hover:text-red-500 transition-colors"
                  >
                    <Trash2 className="w-5 h-5" />
                  </button>

                  <div className="flex gap-4 items-center">
                    <div className="w-24 h-24 bg-white rounded-2xl p-2 border border-emerald-100 shadow-sm">
                      <img src={item.imageUrl} className="w-full h-full object-contain" alt="" />
                    </div>
                    <div className="flex-1">
                      <input 
                        type="text" 
                        value={item.name}
                        onChange={(e) => {
                          const next = [...pendingReviewItems];
                          next[idx].name = e.target.value;
                          setPendingReviewItems(next);
                        }}
                        className="text-lg font-bold bg-transparent border-b border-dashed border-emerald-200 focus:border-emerald-600 outline-none w-full mb-1 text-emerald-900"
                      />
                      <select 
                        value={item.category}
                        onChange={(e) => {
                          const next = [...pendingReviewItems];
                          next[idx].category = e.target.value as Category;
                          setPendingReviewItems(next);
                        }}
                        className="text-sm font-semibold text-emerald-600 outline-none bg-transparent"
                      >
                        {Object.values(Category).map(c => <option key={c} value={c}>{c}</option>)}
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-6">
                    <div>
                      <label className="text-[10px] font-bold uppercase tracking-widest text-emerald-800/40 block mb-2">Color Palette</label>
                      <ColorPicker 
                        currentColor={item.tags.color || '#FFFFFF'} 
                        onSelect={(color) => {
                          const next = [...pendingReviewItems];
                          next[idx].tags = { ...next[idx].tags, color };
                          setPendingReviewItems(next);
                        }} 
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <label className="text-[10px] font-bold uppercase tracking-widest text-emerald-800/40 block mb-1">Season</label>
                        <input 
                          type="text" 
                          value={item.tags.season || ''}
                          onChange={(e) => {
                            const next = [...pendingReviewItems];
                            next[idx].tags = { ...next[idx].tags, season: e.target.value };
                            setPendingReviewItems(next);
                          }}
                          className="w-full bg-white border border-emerald-100 px-3 py-1.5 rounded-xl text-xs font-medium text-emerald-900 outline-none focus:ring-1 focus:ring-emerald-600"
                        />
                      </div>
                      <div>
                        <label className="text-[10px] font-bold uppercase tracking-widest text-emerald-800/40 block mb-1">Retail ₹</label>
                        <input 
                          type="number" 
                          value={item.price || ''}
                          onChange={(e) => {
                            const next = [...pendingReviewItems];
                            next[idx].price = parseFloat(e.target.value) || undefined;
                            setPendingReviewItems(next);
                          }}
                          placeholder="0.00"
                          className="w-full bg-white border border-emerald-100 px-3 py-1.5 rounded-xl text-xs font-medium text-emerald-900 outline-none focus:ring-1 focus:ring-emerald-600"
                        />
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <button 
              onClick={savePendingReviewItems}
              className="w-full bg-emerald-900 text-white py-5 rounded-[2rem] font-bold flex items-center justify-center gap-3 hover:bg-emerald-950 transition-all active:scale-95 shadow-2xl shadow-emerald-900/20 text-lg"
            >
              <Check className="w-6 h-6" /> Add Pieces to Closet
            </button>
          </div>
        </div>
      )}

      {/* Edit Item Modal (Single) */}
      {editingItem && (
        <div className="fixed inset-0 bg-emerald-950/60 backdrop-blur-md z-[60] flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-lg rounded-[2.5rem] p-8 shadow-2xl overflow-y-auto max-h-[90vh] border border-emerald-50">
            <div className="flex justify-between items-center mb-6">
              <h2 className="text-2xl font-serif text-emerald-900">Item Insights</h2>
              <button onClick={() => setEditingItem(null)} className="p-2 hover:bg-emerald-50 rounded-full text-emerald-900 transition-colors">
                <X className="w-5 h-5" />
              </button>
            </div>
            
            <div className="flex items-center gap-6 mb-8 bg-emerald-50/50 p-4 rounded-3xl border border-emerald-100">
              <div className="bg-white p-2 rounded-2xl border border-emerald-100 shadow-sm">
                <img src={editingItem.imageUrl} className="w-28 h-28 rounded-xl object-contain" alt="" />
              </div>
              <div className="flex-1">
                <input 
                  type="text" 
                  defaultValue={editingItem.name}
                  onBlur={(e) => setEditingItem({...editingItem, name: e.target.value})}
                  className="font-bold text-xl block w-full bg-transparent border-none focus:ring-0 p-0 text-emerald-900"
                />
                <p className="text-emerald-600 font-medium text-sm">{editingItem.category}</p>
              </div>
            </div>

            <div className="space-y-8">
              <div>
                <label className="text-xs font-bold uppercase tracking-widest text-emerald-800/40 block mb-3 flex items-center gap-2">
                  <Palette className="w-3 h-3" /> Color Palette
                </label>
                <ColorPicker 
                  currentColor={editingItem.tags.color || '#FFFFFF'} 
                  onSelect={(color) => setEditingItem({
                    ...editingItem, 
                    tags: { ...editingItem.tags, color }
                  })} 
                />
              </div>

              <div>
                <label className="text-xs font-bold uppercase tracking-widest text-emerald-800/40 block mb-1">Retail Value</label>
                <div className="relative">
                   <div className="absolute left-4 top-1/2 -translate-y-1/2 text-emerald-600">₹</div>
                   <input 
                    type="number" 
                    defaultValue={editingItem.price}
                    onBlur={(e) => setEditingItem({...editingItem, price: parseFloat(e.target.value) || undefined})}
                    className="w-full bg-emerald-50/30 border border-emerald-100 pl-8 pr-4 py-3 rounded-xl focus:ring-2 focus:ring-emerald-600 outline-none transition-all text-sm font-medium text-emerald-900"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {(['season', 'material', 'style', 'niche', 'occasions', 'weather'] as const).map(tagKey => (
                  <div key={tagKey}>
                    <label className="text-xs font-bold uppercase tracking-widest text-emerald-800/40 block mb-1">{tagKey}</label>
                    <input 
                      type="text" 
                      defaultValue={editingItem.tags[tagKey] || ''}
                      onBlur={(e) => {
                        if (editingItem) {
                          const nextTags = { ...editingItem.tags, [tagKey]: e.target.value };
                          setEditingItem({ ...editingItem, tags: nextTags });
                        }
                      }}
                      className="w-full bg-emerald-50/30 border border-emerald-100 px-4 py-2.5 rounded-xl focus:ring-2 focus:ring-emerald-600 outline-none transition-all text-sm text-emerald-900"
                    />
                  </div>
                ))}
              </div>
            </div>

            <button 
              onClick={() => updateItemTags(editingItem.id, editingItem.tags, editingItem.price)}
              className="w-full bg-emerald-900 text-white mt-8 py-3.5 rounded-2xl font-bold flex items-center justify-center gap-2 hover:bg-emerald-950 transition-all active:scale-95 shadow-lg shadow-emerald-900/10"
            >
              <Check className="w-5 h-5" /> Save Insights
            </button>
          </div>
        </div>
      )}

      {/* Header */}
      <header className="sticky top-0 bg-white/60 backdrop-blur-md z-40 border-b border-emerald-100/50 shadow-sm">
        <div className="max-w-6xl mx-auto px-4 h-20 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-emerald-900 rounded-xl flex items-center justify-center text-white shadow-lg shadow-emerald-900/20">
              <Sparkles className="w-6 h-6" />
            </div>
            <h1 className="text-2xl font-serif tracking-tight text-emerald-900">LuxeWardrobe AI</h1>
          </div>
          
          <div className="flex items-center gap-3">
            <label className="cursor-pointer bg-emerald-50 text-emerald-700 border border-emerald-100 px-5 py-2.5 rounded-full flex items-center gap-2 hover:bg-emerald-100 transition-all shadow-sm active:scale-95 text-sm font-bold">
              <Wand2 className="w-4 h-4" />
              <span className="hidden sm:inline">Magic Upload</span>
              <input type="file" accept="image/*" multiple className="hidden" onChange={(e) => handleFileUpload(e, true)} />
            </label>
            <label className="cursor-pointer bg-emerald-900 text-white px-5 py-2.5 rounded-full flex items-center gap-2 hover:bg-emerald-950 transition-all shadow-md active:scale-95 text-sm font-semibold">
              <Camera className="w-4 h-4" />
              <span className="hidden sm:inline">Add Pieces</span>
              <input type="file" accept="image/*" multiple className="hidden" onChange={(e) => handleFileUpload(e, false)} />
            </label>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 pt-8">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8">
          <div className="flex gap-2 bg-emerald-50/80 p-1 rounded-2xl w-fit overflow-x-auto no-scrollbar border border-emerald-100/50 shadow-sm backdrop-blur-sm">
            <button onClick={() => setActiveTab('wardrobe')} className={`flex items-center gap-2 px-5 py-2.5 rounded-xl transition-all whitespace-nowrap ${activeTab === 'wardrobe' ? 'bg-white shadow-sm text-emerald-900 border border-emerald-100' : 'text-emerald-800/60 hover:text-emerald-900'}`}>
              <LayoutGrid className="w-4 h-4" />
              <span className="font-semibold">Closet</span>
            </button>
            <button onClick={() => setActiveTab('outfits')} className={`flex items-center gap-2 px-5 py-2.5 rounded-xl transition-all whitespace-nowrap ${activeTab === 'outfits' ? 'bg-white shadow-sm text-emerald-900 border border-emerald-100' : 'text-emerald-800/60 hover:text-emerald-900'}`}>
              <Sparkles className="w-4 h-4" />
              <span className="font-semibold">Outfit AI</span>
            </button>
            <button onClick={() => setActiveTab('lookbook')} className={`flex items-center gap-2 px-5 py-2.5 rounded-xl transition-all whitespace-nowrap ${activeTab === 'lookbook' ? 'bg-white shadow-sm text-emerald-900 border border-emerald-100' : 'text-emerald-800/60 hover:text-emerald-900'}`}>
              <Heart className="w-4 h-4" />
              <span className="font-semibold">Lookbook</span>
            </button>
          </div>

          {activeTab === 'wardrobe' && wardrobe.length > 0 && (
            <div className="flex items-center gap-4">
               <div className="hidden lg:flex items-center gap-2 px-4 py-2.5 bg-emerald-100/50 backdrop-blur-sm rounded-xl border border-emerald-200/50 shadow-sm">
                 <Wallet className="w-4 h-4 text-emerald-600" />
                 <span className="text-sm font-bold text-emerald-900">Value: ₹{totalValue.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
               </div>
               <button onClick={() => setIsFilterPanelOpen(!isFilterPanelOpen)} className={`flex items-center gap-2 px-5 py-2.5 rounded-xl border transition-all font-semibold ${isFilterPanelOpen || Object.keys(activeFilters).length > 0 || selectedCategory !== 'All' || showOnlyAvailable ? 'bg-emerald-900 text-white border-emerald-900 shadow-lg shadow-emerald-900/10' : 'bg-white/80 backdrop-blur-sm text-emerald-800 border-emerald-100 hover:border-emerald-300 shadow-sm'}`}>
                <Filter className="w-4 h-4" />
                Filters {(Object.keys(activeFilters).length > 0 || selectedCategory !== 'All' || showOnlyAvailable) && `(${Object.keys(activeFilters).length + (selectedCategory !== 'All' ? 1 : 0) + (showOnlyAvailable ? 1 : 0)})`}
              </button>
            </div>
          )}
        </div>

        {activeTab === 'wardrobe' ? (
          <>
            <div className="flex items-center gap-6 mb-8 border-b border-emerald-100 pb-2 overflow-x-auto no-scrollbar">
              <button onClick={() => { setWardrobeSubTab('all'); clearFilters(); }} className={`pb-3 text-sm font-bold uppercase tracking-widest transition-all relative flex-shrink-0 ${wardrobeSubTab === 'all' ? 'text-emerald-900' : 'text-emerald-800/40 hover:text-emerald-800'}`}>All Pieces{wardrobeSubTab === 'all' && <div className="absolute bottom-0 left-0 right-0 h-1 bg-emerald-900 rounded-full" />}</button>
              <button onClick={() => { setWardrobeSubTab('clothing'); clearFilters(); }} className={`pb-3 text-sm font-bold uppercase tracking-widest transition-all relative flex items-center gap-2 flex-shrink-0 ${wardrobeSubTab === 'clothing' ? 'text-emerald-900' : 'text-emerald-800/40 hover:text-emerald-800'}`}><Shirt className="w-4 h-4" />Clothing{wardrobeSubTab === 'clothing' && <div className="absolute bottom-0 left-0 right-0 h-1 bg-emerald-900 rounded-full" />}</button>
              <button onClick={() => { setWardrobeSubTab('shoes'); clearFilters(); }} className={`pb-3 text-sm font-bold uppercase tracking-widest transition-all relative flex items-center gap-2 flex-shrink-0 ${wardrobeSubTab === 'shoes' ? 'text-emerald-900' : 'text-emerald-800/40 hover:text-emerald-800'}`}><Footprints className="w-4 h-4" />Shoes{wardrobeSubTab === 'shoes' && <div className="absolute bottom-0 left-0 right-0 h-1 bg-emerald-900 rounded-full" />}</button>
              <button onClick={() => { setWardrobeSubTab('accessories'); clearFilters(); }} className={`pb-3 text-sm font-bold uppercase tracking-widest transition-all relative flex items-center gap-2 flex-shrink-0 ${wardrobeSubTab === 'accessories' ? 'text-emerald-900' : 'text-emerald-800/40 hover:text-emerald-800'}`}><Watch className="w-4 h-4" />Accessories{wardrobeSubTab === 'accessories' && <div className="absolute bottom-0 left-0 right-0 h-1 bg-emerald-900 rounded-full" />}</button>
            </div>

            {wardrobe.length > 0 ? (
              <div className="flex flex-col lg:flex-row gap-8">
                {isFilterPanelOpen && (
                  <div className="w-full lg:w-64 flex-shrink-0 animate-in slide-in-from-left duration-300">
                    <div className="bg-white/80 backdrop-blur-md rounded-3xl p-6 border border-emerald-100 sticky top-24 shadow-xl max-h-[70vh] overflow-y-auto no-scrollbar">
                      <div className="flex justify-between items-center mb-6">
                        <h3 className="font-bold text-lg text-emerald-900">Filter By</h3>
                        {(Object.keys(activeFilters).length > 0 || selectedCategory !== 'All' || showOnlyAvailable) && (<button onClick={clearFilters} className="text-xs text-emerald-600 font-bold uppercase hover:underline">Clear All</button>)}
                      </div>
                      <div className="space-y-6">
                        <div className="pb-4 border-b border-emerald-50">
                          <p className="text-xs font-bold text-emerald-800/40 uppercase mb-3 tracking-widest">Status</p>
                          <button onClick={() => setShowOnlyAvailable(!showOnlyAvailable)} className={`flex items-center justify-between w-full px-4 py-2.5 rounded-xl border transition-all ${showOnlyAvailable ? 'bg-emerald-50 border-emerald-200 text-emerald-700' : 'bg-emerald-50/50 border-emerald-100 text-emerald-600'}`}><span className="text-xs font-bold">Available Only</span>{showOnlyAvailable ? <ToggleRight className="w-5 h-5" /> : <ToggleLeft className="w-5 h-5" />}</button>
                        </div>
                        {wardrobeSubTab === 'all' && (
                          <div>
                            <p className="text-xs font-bold text-emerald-800/40 uppercase mb-3 tracking-widest">Category</p>
                            <div className="flex flex-wrap gap-2">
                              {['All', ...Object.values(Category)].map(cat => (<button key={cat} onClick={() => setSelectedCategory(cat as any)} className={`px-3 py-1.5 rounded-full text-xs transition-all font-medium ${selectedCategory === cat ? 'bg-emerald-900 text-white shadow-md' : 'bg-emerald-50/50 text-emerald-800 border border-emerald-100 hover:border-emerald-300'}`}>{cat}</button>))}
                            </div>
                          </div>
                        )}
                        {(['season', 'style', 'niche', 'weather'] as const).map(tagKey => (availableTags[tagKey].length > 0 && (<div key={tagKey}><p className="text-xs font-bold text-emerald-800/40 uppercase mb-3 tracking-widest">{tagKey}</p><div className="flex flex-wrap gap-2">{availableTags[tagKey].map(val => (<button key={val} onClick={() => toggleFilter(tagKey, val)} className={`px-3 py-1.5 rounded-full text-xs transition-all font-medium ${activeFilters[tagKey] === val ? 'bg-emerald-600 text-white shadow-md' : 'bg-emerald-50/50 text-emerald-800 border border-emerald-100 hover:border-emerald-300'}`}>{val}</button>))}</div></div>)))}
                      </div>
                    </div>
                  </div>
                )}
                <div className="flex-1">
                  {filteredWardrobe.length === 0 ? (<div className="text-center py-20 bg-emerald-50/20 rounded-[2.5rem] border border-dashed border-emerald-200"><div className="w-20 h-20 bg-emerald-50 rounded-full flex items-center justify-center mx-auto mb-4"><Shirt className="w-10 h-10 text-emerald-200" /></div><p className="text-emerald-800/60 font-medium">No items found in this section.</p><button onClick={clearFilters} className="mt-4 text-emerald-900 font-bold underline">Reset all filters</button></div>) : (
                    <div className="grid grid-cols-2 sm:grid-cols-2 md:grid-cols-2 xl:grid-cols-3 gap-6">
                      {filteredWardrobe.map(item => (
                        <div key={item.id} className={`group relative bg-white rounded-[2rem] overflow-hidden border border-emerald-50 shadow-sm hover:shadow-xl transition-all flex flex-col ${!item.isAvailable ? 'opacity-50 grayscale-[0.5]' : ''}`}>
                          <div className="aspect-[4/5] overflow-hidden bg-white relative p-4 flex items-center justify-center border-b border-emerald-50">
                            <img src={item.imageUrl} alt={item.name} className="max-w-full max-h-full object-contain transition-transform group-hover:scale-105" />
                            
                            <button 
                              onClick={(e) => { e.stopPropagation(); removeItem(item.id); }} 
                              className="absolute top-3 left-3 p-2 bg-white/90 backdrop-blur rounded-full text-red-500 shadow-md hover:bg-red-500 hover:text-white transition-all z-20"
                              title="Delete immediately"
                            >
                              <Trash2 className="w-5 h-5" />
                            </button>

                            <button onClick={(e) => { e.stopPropagation(); toggleAvailability(item.id); }} className={`absolute top-3 right-3 p-2 rounded-full shadow-md transition-all z-10 ${item.isAvailable ? 'bg-emerald-600 text-white' : 'bg-white/90 text-emerald-300 border border-emerald-100'}`} title={item.isAvailable ? "Available" : "Unavailable"}>{item.isAvailable ? <CheckCircle2 className="w-5 h-5" /> : <Circle className="w-5 h-5" />}</button>
                            
                            <div className="absolute bottom-3 left-3 flex flex-col gap-1.5">
                              {item.price !== undefined && (
                                <div className="bg-white/90 backdrop-blur px-2.5 py-1 rounded-full text-[10px] font-black text-emerald-900 shadow-sm border border-emerald-100 w-fit">
                                  ₹{item.price.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                                </div>
                              )}
                              {item.tags.color && (
                                <div 
                                  className="w-4 h-4 rounded-full border border-white shadow-md"
                                  style={{ backgroundColor: item.tags.color }}
                                  title={item.tags.color}
                                />
                              )}
                            </div>

                            <div className="absolute top-14 right-3 flex flex-col gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                              <button onClick={() => setEditingItem(item)} className="p-2.5 bg-white/90 backdrop-blur rounded-full text-emerald-800 shadow-md hover:bg-emerald-900 hover:text-white transition-all"><Edit3 className="w-4 h-4" /></button>
                            </div>
                          </div>
                          <div className="p-4 flex flex-col flex-1">
                            <div className="flex justify-between items-start mb-1">
                              <p className="text-[10px] font-bold uppercase tracking-widest text-emerald-600">{item.category}</p>
                              {item.category === Category.ACCESSORIES && <Gem className="w-3.5 h-3.5 text-emerald-400" />}
                            </div>
                            <h4 className="text-sm font-semibold text-emerald-900 mb-2 truncate">{item.name}</h4>
                            <div className="flex flex-wrap gap-1.5 mt-auto">
                              <TagBadge label="Niche" value={item.tags.niche} colorClass="bg-emerald-100 text-emerald-800" icon={<Tag className="w-full h-full" />} />
                              <TagBadge label="Weather" value={item.tags.weather} colorClass="bg-emerald-50 text-emerald-700" icon={<CloudSun className="w-full h-full" />} />
                              <TagBadge label="Occasion" value={item.tags.occasions} colorClass="bg-emerald-50 text-emerald-700" icon={<MapPin className="w-full h-full" />} />
                              <TagBadge label="Season" value={item.tags.season} colorClass="bg-emerald-100 text-emerald-800" />
                              <TagBadge label="Style" value={item.tags.style} colorClass="bg-emerald-50 text-emerald-700" />
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center py-20 text-center"><div className="w-24 h-24 bg-emerald-50 rounded-full flex items-center justify-center mb-6"><Shirt className="w-12 h-12 text-emerald-200" /></div><h3 className="text-2xl font-serif mb-2 text-emerald-900">Your wardrobe is empty</h3><p className="text-emerald-800/60 max-w-sm mb-8">Start your digital collection by adding photos of your favorite clothes and accessories.</p><button onClick={() => {(document.querySelector('input[type="file"]') as HTMLInputElement)?.click()}} className="bg-emerald-900 text-white px-8 py-3 rounded-full flex items-center gap-2 hover:bg-emerald-950 transition-all shadow-lg active:scale-95 font-semibold"><Plus className="w-5 h-5" />Add First Item</button></div>
            )}
          </>
        ) : activeTab === 'outfits' ? (
          <div className="max-w-4xl mx-auto animate-in fade-in slide-in-from-bottom-4 duration-500">
            <div className="bg-white/90 backdrop-blur-sm rounded-[2.5rem] p-8 shadow-xl border border-emerald-100">
              <div className="mb-8">
                <div className="flex justify-between items-start mb-6">
                  <div>
                    <h2 className="text-3xl font-serif mb-2 text-emerald-900">AI Stylist</h2>
                    <p className="text-emerald-800/60 font-medium">Choose how you want to be styled today.</p>
                  </div>
                  <div className="flex bg-emerald-50/50 p-1 rounded-2xl border border-emerald-100">
                    <button 
                      onClick={() => setStylingMode('occasion')}
                      className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 ${stylingMode === 'occasion' ? 'bg-white shadow-sm text-emerald-900' : 'text-emerald-800/40 hover:text-emerald-900'}`}
                    >
                      <MapPin className="w-3 h-3" /> Occasion
                    </button>
                    <button 
                      onClick={() => setStylingMode('color')}
                      className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 ${stylingMode === 'color' ? 'bg-white shadow-sm text-emerald-900' : 'text-emerald-800/40 hover:text-emerald-900'}`}
                    >
                      <Pipette className="w-3 h-3" /> Color Study
                    </button>
                  </div>
                </div>

                {stylingMode === 'occasion' ? (
                  <div className="relative">
                    <input 
                      type="text" 
                      value={occasionInput} 
                      onChange={(e) => setOccasionInput(e.target.value)} 
                      placeholder="e.g., A rainy first date, a high-stakes job interview..." 
                      className="w-full px-6 py-5 bg-emerald-50/20 border-emerald-100 border rounded-2xl text-lg focus:ring-2 focus:ring-emerald-900 outline-none transition-all placeholder:text-emerald-800/30 text-emerald-900" 
                    />
                    <button onClick={getOutfitSuggestion} className="absolute right-3 top-3 bottom-3 bg-emerald-900 text-white px-6 rounded-xl hover:bg-emerald-950 transition-all flex items-center gap-2 font-bold shadow-md">Dress Me <ChevronRight className="w-4 h-4" /></button>
                  </div>
                ) : (
                  <div className="bg-emerald-50/30 p-8 rounded-[2rem] border border-emerald-100 flex flex-col md:flex-row items-center gap-8">
                    <div className="flex-1">
                      <p className="text-sm font-bold text-emerald-800/60 uppercase tracking-widest mb-4">Select Primary Color</p>
                      <ColorPicker currentColor={stylingColor} onSelect={setStylingColor} />
                    </div>
                    <div className="h-px w-full md:h-20 md:w-px bg-emerald-100" />
                    <button 
                      onClick={getOutfitSuggestion} 
                      className="bg-emerald-900 text-white px-10 py-5 rounded-2xl hover:bg-emerald-950 transition-all flex items-center gap-3 font-bold shadow-xl active:scale-95 group"
                    >
                      Coordinate Around {stylingColor}
                      <Sparkles className="w-5 h-5 group-hover:animate-pulse" />
                    </button>
                  </div>
                )}
              </div>

              {suggestion && (
                <div className="animate-in fade-in slide-in-from-bottom-4 duration-500">
                  <div className="h-px bg-emerald-50 mb-8" />
                  <div className="flex justify-between items-center mb-6">
                    <div className="flex flex-col">
                      <h3 className="text-xl font-serif flex items-center gap-2 text-emerald-900"><Sparkles className="w-5 h-5 text-emerald-600" />The Curated Look</h3>
                      <span className="text-xs font-bold text-emerald-600 uppercase tracking-widest mt-1">{suggestion.niche}</span>
                    </div>
                    <button onClick={saveOutfit} className="flex items-center gap-2 bg-emerald-50 text-emerald-700 px-4 py-2 rounded-xl hover:bg-emerald-100 transition-all font-bold text-sm border border-emerald-100"><Bookmark className="w-4 h-4" /> Save to Lookbook</button>
                  </div>
                  <div className="grid md:grid-cols-2 gap-12">
                    <div className="grid grid-cols-2 gap-3">
                      {suggestion.itemIds.map(id => { 
                        const item = wardrobe.find(i => i.id === id); 
                        if (!item) return null; 
                        return (
                          <div key={id} className="bg-white rounded-2xl overflow-hidden border border-emerald-100 p-2 shadow-sm">
                            <img src={item.imageUrl} alt={item.name} className="w-full aspect-square object-contain" />
                            <div className="p-3">
                              <p className="text-[10px] font-bold text-emerald-400 uppercase">{item.category}</p>
                              <p className="text-xs font-semibold truncate text-emerald-900">{item.name}</p>
                            </div>
                          </div>
                        ); 
                      })}
                    </div>
                    <div className="space-y-6">
                      <div className="bg-emerald-50/50 p-6 rounded-3xl border border-emerald-100 shadow-inner">
                        <h4 className="font-bold text-emerald-800 mb-2 flex items-center gap-2"><Info className="w-4 h-4" /> Style Rationale</h4>
                        <p className="text-emerald-900 leading-relaxed italic">"{suggestion.explanation}"</p>
                      </div>
                      <div>
                        <h4 className="font-bold text-emerald-900 mb-3 text-sm tracking-wider uppercase opacity-50">Expert Notes</h4>
                        <ul className="space-y-3">
                          {suggestion.styleTips.split('.').filter(s => s.trim().length > 0).map((tip, i) => (
                            <li key={i} className="flex gap-3 text-sm text-emerald-800 font-medium">
                              <span className="text-emerald-600 font-bold">•</span>{tip.trim()}.
                            </li>
                          ))}
                        </ul>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        ) : (
          <div className="max-w-6xl mx-auto">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-12">
              <div>
                <h2 className="text-4xl font-serif mb-2 text-emerald-900">My Lookbook</h2>
                <p className="text-emerald-800/60 font-medium">Your curated style archive, organized by aesthetic.</p>
              </div>
              
              <div className="flex flex-col sm:flex-row gap-4">
                {savedOutfits.length > 0 && (
                  <div className="flex items-center gap-2 bg-emerald-50/50 p-1 rounded-2xl border border-emerald-100/50 backdrop-blur-sm h-fit">
                    <button 
                      onClick={() => setLookbookSort('date')} 
                      className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 ${
                        lookbookSort === 'date' ? 'bg-white text-emerald-900 shadow-sm' : 'text-emerald-800/40 hover:text-emerald-900'
                      }`}
                    >
                      <Calendar className="w-3 h-3" /> Recent
                    </button>
                    <button 
                      onClick={() => setLookbookSort('rating')} 
                      className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 ${
                        lookbookSort === 'rating' ? 'bg-white text-emerald-900 shadow-sm' : 'text-emerald-800/40 hover:text-emerald-900'
                      }`}
                    >
                      <ArrowUpDown className="w-3 h-3" /> Top Rated
                    </button>
                  </div>
                )}
                
                {savedOutfits.length > 0 && (
                  <div className="flex gap-2 overflow-x-auto no-scrollbar pb-2">
                    {lookbookNiches.map(niche => (
                      <button
                        key={niche}
                        onClick={() => setActiveLookbookNiche(niche)}
                        className={`px-4 py-2 rounded-full text-xs font-bold transition-all whitespace-nowrap ${
                          activeLookbookNiche === niche ? 'bg-emerald-900 text-white shadow-md' : 'bg-emerald-50/80 backdrop-blur-sm text-emerald-800 hover:bg-emerald-100 border border-emerald-100'
                        }`}
                      >
                        {niche}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {savedOutfits.length === 0 ? (
              <div className="bg-white/50 backdrop-blur-sm rounded-[2.5rem] p-20 text-center border border-dashed border-emerald-100"><div className="w-20 h-20 bg-emerald-50 rounded-full flex items-center justify-center mx-auto mb-6"><Heart className="w-10 h-10 text-emerald-200" /></div><h3 className="text-xl font-medium mb-2 text-emerald-900">No saved outfits yet</h3><p className="text-emerald-800/50 mb-8 font-medium">Generated looks you love will appear here for quick reference.</p><button onClick={() => setActiveTab('outfits')} className="text-emerald-900 font-bold underline hover:text-emerald-700">Generate an outfit</button></div>
            ) : (
              <div className="space-y-16">
                {Object.entries(groupedSavedOutfits)
                  .filter(([niche]) => activeLookbookNiche === 'All' || activeLookbookNiche === niche)
                  .map(([niche, outfits]) => (
                    <section key={niche} className="animate-in fade-in duration-700">
                      <div className="flex items-center gap-3 mb-8">
                        <div className="w-8 h-8 bg-emerald-900 rounded-lg flex items-center justify-center text-white shadow-lg shadow-emerald-900/10"><Layers className="w-4 h-4" /></div>
                        <h3 className="text-2xl font-serif tracking-tight text-emerald-900">{niche}</h3>
                        <div className="h-px bg-emerald-100/50 flex-1 ml-4" />
                        <span className="text-xs font-bold text-emerald-400 uppercase tracking-widest">{outfits.length} Look{outfits.length !== 1 && 's'}</span>
                      </div>
                      
                      <div className="grid gap-8">
                        {outfits.map(outfit => (
                          <div key={outfit.id} className="bg-white/90 backdrop-blur-sm rounded-[2.5rem] p-8 border border-emerald-100 shadow-sm hover:shadow-lg transition-all group/card">
                            <div className="flex flex-col md:flex-row gap-8">
                              <div className="w-full md:w-1/3 grid grid-cols-2 gap-2">
                                {outfit.itemIds.slice(0, 4).map(id => {
                                  const item = wardrobe.find(i => i.id === id);
                                  return item ? (<div key={id} className="aspect-square bg-white rounded-2xl overflow-hidden p-1 border border-emerald-50 shadow-sm"><img src={item.imageUrl} className="w-full h-full object-contain" alt="" /></div>) : null;
                                })}
                              </div>
                              <div className="flex-1">
                                <div className="flex justify-between items-start mb-4">
                                  <div>
                                    <div className="flex items-center gap-4 mb-1">
                                      <h3 className="text-2xl font-serif text-emerald-900">{outfit.occasion}</h3>
                                      <StarRating 
                                        rating={outfit.rating} 
                                        onRate={(r) => updateOutfitRating(outfit.id, r)}
                                        size={18}
                                      />
                                    </div>
                                    <div className="flex items-center gap-3">
                                      <div className="flex items-center gap-1.5 text-xs text-emerald-800/40 font-bold uppercase tracking-wider"><Calendar className="w-3 h-3" />{new Date(outfit.createdAt).toLocaleDateString()}</div>
                                      <div className="w-1 h-1 bg-emerald-100 rounded-full" />
                                      {editingNicheOutfitId === outfit.id ? (
                                        <div className="flex items-center gap-2">
                                          <input 
                                            type="text" 
                                            value={newNicheValue} 
                                            onChange={(e) => setNewNicheValue(e.target.value)}
                                            onKeyDown={(e) => e.key === 'Enter' && updateOutfitNiche(outfit.id, newNicheValue)}
                                            autoFocus
                                            className="px-2 py-0.5 bg-emerald-50 border border-emerald-200 rounded text-[10px] font-bold text-emerald-900 outline-none"
                                          />
                                          <button onClick={() => updateOutfitNiche(outfit.id, newNicheValue)}><CheckCircle className="w-3.5 h-3.5 text-emerald-600" /></button>
                                          <button onClick={() => setEditingNicheOutfitId(null)}><X className="w-3.5 h-3.5 text-emerald-400" /></button>
                                        </div>
                                      ) : (
                                        <button 
                                          onClick={() => {
                                            setEditingNicheOutfitId(outfit.id);
                                            setNewNicheValue(outfit.niche);
                                          }}
                                          className="text-[10px] font-black text-emerald-600 uppercase tracking-widest hover:underline flex items-center gap-1"
                                        >
                                          {outfit.niche}
                                          <Edit3 className="w-2.5 h-2.5 opacity-0 group-hover/card:opacity-100 transition-opacity" />
                                        </button>
                                      )}
                                    </div>
                                  </div>
                                  <div className="flex gap-2">
                                    <button 
                                      onClick={() => shareOutfit(outfit)} 
                                      className="p-2 text-emerald-400 hover:text-emerald-900 transition-colors"
                                      title="Share outfit details"
                                    >
                                      <Share2 className="w-5 h-5" />
                                    </button>
                                    <button onClick={() => removeSavedOutfit(outfit.id)} className="p-2 text-emerald-200 hover:text-red-500 transition-colors"><Trash2 className="w-5 h-5" /></button>
                                  </div>
                                </div>
                                <p className="text-emerald-900/80 mb-6 leading-relaxed italic bg-emerald-50/30 p-4 rounded-2xl border border-emerald-50 shadow-inner font-medium">"{outfit.explanation}"</p>
                                <div className="flex flex-wrap gap-2">
                                  {outfit.itemIds.map(id => {
                                    const item = wardrobe.find(i => i.id === id);
                                    return item ? (<span key={id} className="px-3 py-1 bg-white border border-emerald-100 rounded-full text-[10px] font-bold uppercase tracking-tight text-emerald-800/50 shadow-sm">{item.name}</span>) : null;
                                  })}
                                </div>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    </section>
                  ))}
              </div>
            )}
          </div>
        )}
      </main>

      {/* Floating Action Bar */}
      <nav className="fixed bottom-0 inset-x-0 h-20 bg-white/80 backdrop-blur-md border-t border-emerald-100/50 md:hidden z-40 flex items-center justify-around px-4">
        <button onClick={() => setActiveTab('wardrobe')} className={`flex flex-col items-center gap-1 transition-colors ${activeTab === 'wardrobe' ? 'text-emerald-900 font-bold' : 'text-emerald-800/40'}`}><LayoutGrid className="w-6 h-6" /><span className="text-[10px] font-bold uppercase tracking-widest">Closet</span></button>
        <button onClick={() => setActiveTab('outfits')} className={`flex flex-col items-center gap-1 transition-colors ${activeTab === 'outfits' ? 'text-emerald-900 font-bold' : 'text-emerald-800/40'}`}><Sparkles className="w-6 h-6" /><span className="text-[10px] font-bold uppercase tracking-widest">Stylist</span></button>
        <button onClick={() => setActiveTab('lookbook')} className={`flex flex-col items-center gap-1 transition-colors ${activeTab === 'lookbook' ? 'text-emerald-900 font-bold' : 'text-emerald-800/40'}`}><Heart className="w-6 h-6" /><span className="text-[10px] font-bold uppercase tracking-widest">Looks</span></button>
      </nav>
    </div>
  );
};

export default App;
