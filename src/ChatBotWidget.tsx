import React, { useEffect, useRef, useState } from 'react';
import { buildFacebookMessengerUrl, openGoogleReviewPopup } from './googleReviewUtils';

export interface ChatBotVehicle {
  id: string;
  brand: string;
  name: string;
  price: string;
  numericPrice: number;
  categoryKey: 'underbone-clutch' | 'scooters' | 'superbikes' | 'cars';
  categoryBadge: string;
  image: string;
  isNewArrival?: boolean;
  hasActiveSale?: boolean;
}

export interface ChatBotSiteInfo {
  siteName: string;
  contactPhone: string;
  contactEmail: string;
  operationalHours: string;
  addressLine: string;
  facebookUrl: string;
  googleReviewUrl?: string;
}

interface ChatBotWidgetProps {
  vehicles: ChatBotVehicle[];
  siteInfo: ChatBotSiteInfo;
  userEmail?: string;
  isSignedIn: boolean;
  onSelectVehicle: (vehicleId: string) => void;
  onSearchCatalog: (query: string) => void;
  onBrowseCategory: (
    category: 'all' | 'on-sale' | 'new-arrivals' | 'motors' | 'scooters' | 'superbikes' | 'cars'
  ) => void;
  onOpenAuth: (mode: 'login' | 'register') => void;
  onOpenFavorites: () => void;
  onOpenBookVisit: () => void;
  onScrollToMap: () => void;
}

interface ChatActionButton {
  label: string;
  icon?: string;
  variant?: 'primary' | 'secondary';
  onClick: () => void;
}

interface ChatMessage {
  id: string;
  sender: 'bot' | 'user';
  text: string;
  bullets?: string[];
  vehicles?: ChatBotVehicle[];
  actions?: ChatActionButton[];
  timestamp: string;
}

function formatNowTime(): string {
  return new Date().toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
  });
}

function parseBudgetCeiling(query: string): number | null {
  const lower = query.toLowerCase();
  const match = lower.match(
    /(?:under|below|less than|max|budget|below|<=?)\s*(?:php|p|₱)?\s*(\d+(?:\.\d+)?)\s*(k|m)?/i
  );
  if (!match) return null;
  const num = Number.parseFloat(match[1]);
  if (!Number.isFinite(num) || num <= 0) return null;
  const suffix = (match[2] || '').toLowerCase();
  if (suffix === 'k') return num * 1000;
  if (suffix === 'm') return num * 1000000;
  return num < 1000 ? num * 1000 : num;
}

export const ChatBotWidget: React.FC<ChatBotWidgetProps> = ({
  vehicles,
  siteInfo,
  userEmail,
  isSignedIn,
  onSelectVehicle,
  onSearchCatalog,
  onBrowseCategory,
  onOpenAuth,
  onOpenFavorites,
  onOpenBookVisit,
  onScrollToMap,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [inputText, setInputText] = useState('');
  const [showHelpMenu, setShowHelpMenu] = useState(false);
  const [isBotTyping, setIsBotTyping] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>(() => [
    {
      id: 'welcome',
      sender: 'bot',
      text: `Hi! Kumusta! I'm the ${siteInfo.siteName || 'JMC CarMoto'} AI Assistant. Ask me in English, Tagalog, or Bisaya — search vehicles (e.g. "Magkano Yamaha NMAX?", "scooters under 100k") or tap HELP for forgot password & showroom guides!`,
      timestamp: formatNowTime(),
    },
  ]);

  const scrollRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const el = scrollRef.current;
    if (el) {
      el.scrollTop = el.scrollHeight;
    }
  }, [messages, isOpen, showHelpMenu, isBotTyping]);

  useEffect(() => {
    if (isOpen) {
      window.setTimeout(() => inputRef.current?.focus(), 120);
    }
  }, [isOpen]);

  const pushBotReply = (reply: Omit<ChatMessage, 'id' | 'sender' | 'timestamp'>) => {
    setMessages((prev) => [
      ...prev,
      {
        id: `bot-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        sender: 'bot',
        timestamp: formatNowTime(),
        ...reply,
      },
    ]);
  };

  const openMessengerChat = (customMessage?: string) => {
    const defaultMsg = `Hi ${siteInfo.siteName || 'JMC CarMoto'}! I'm messaging from your website and would like to inquire.`;
    const url = buildFacebookMessengerUrl(siteInfo.facebookUrl, customMessage || defaultMsg);
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  const buildReplyForQuery = (rawInput: string) => {
    const q = rawInput.trim();
    const lower = q.toLowerCase();

    // 0. Direct Facebook Messenger / Talk to Real Person / Staff (EN / Tagalog / Bisaya)
    if (
      /messenger|fb\s*chat|message\s*jmc|talk\s*to|real\s*person|human|agent|staff|sales\s*rep|live\s*chat|chat\s*with\s*owner|pm\b|dm\b|kausap|makipag\s*usap|istorya|tao\s*diyan|tawag/.test(
        lower
      )
    ) {
      pushBotReply({
        text: `You can message our ${siteInfo.siteName || 'JMC CarMoto'} sales team directly on Facebook Messenger! Clicking below opens Messenger with a ready-to-send website inquiry.`,
        actions: [
          {
            label: 'OPEN JMC MESSENGER ↗',
            icon: 'forum',
            variant: 'primary',
            onClick: () => openMessengerChat(),
          },
          {
            label: 'BOOK SHOWROOM VISIT',
            icon: 'calendar_month',
            variant: 'secondary',
            onClick: () => {
              setIsOpen(false);
              onOpenBookVisit();
            },
          },
        ],
      });
      return;
    }

    // 1. Forgot Password / Reset Password / OTP Help (EN / Tagalog / Bisaya)
    if (
      /forgot|reset\s*pass|recover|otp|verification\s*code|can'?t\s*log\s*in|cannot\s*log\s*in|locked\s*out|change\s*pass|nakalimutan|nalimutan|kalimot|palit\s*pass|bagong\s*pass|hindi\s*maka\s*log|di\s*maka\s*log|dili\s*ka\s*log/.test(
        lower
      )
    ) {
      pushBotReply({
        text: 'Here is how to reset your password using Email OTP:',
        bullets: [
          '1. Click the Profile icon in the top-right corner and open SIGN IN.',
          '2. Click "Forgot password?" right above the password field.',
          '3. Enter your registered email address and click "SEND 6-DIGIT RESET CODE".',
          '4. Check your inbox (or Spam folder) for your JMC CarMoto 6-digit OTP and enter it to verify.',
          '5. Create your new password (8+ characters with at least 1 special character) and click "UPDATE PASSWORD".',
        ],
        actions: [
          {
            label: 'OPEN SIGN IN / FORGOT PASSWORD',
            icon: 'lock_reset',
            variant: 'primary',
            onClick: () => {
              setIsOpen(false);
              onOpenAuth('login');
            },
          },
        ],
      });
      return;
    }

    // 2. Create Account / Sign Up Help (EN / Tagalog / Bisaya)
    if (
      /create\s*account|sign\s*up|register|new\s*account|how\s*to\s*join|gumawa\s*ng\s*account|gawa\s*account|paano\s*mag\s*register|unsaon\s*pag\s*register|himo\s*account/.test(
        lower
      )
    ) {
      pushBotReply({
        text: 'You can create a JMC CarMoto account in two fast ways:',
        bullets: [
          'Option A — Continue with Google: 1-click verification with your Google account, then set a backup password.',
          'Option B — Verify with Real Email: Enter your name, email, and password, agree to Terms & Conditions, and confirm the 6-digit OTP emailed to your inbox.',
          'All saved vehicles and searches on this device automatically sync to your new account!',
        ],
        actions: [
          {
            label: 'CREATE ACCOUNT NOW',
            icon: 'person_add',
            variant: 'primary',
            onClick: () => {
              setIsOpen(false);
              onOpenAuth('register');
            },
          },
        ],
      });
      return;
    }

    // 3. Help Menu / General Website Guide (EN / Tagalog / Bisaya)
    if (/^(help|\?|menu|guide|commands|what can you do|how does this work|tulong|patulong|tabang)$/.test(lower)) {
      setShowHelpMenu(true);
      pushBotReply({
        text: 'I can help you navigate the website and find vehicles fast. Pick a topic from the Help Menu above or try typing:',
        bullets: [
          '• "How to reset forgot password"',
          '• "Show scooters under 100k" or "Yamaha NMAX"',
          '• "On sale" or "New arrivals"',
          '• "Showroom location & hours"',
          '• "Book a viewing or trade-in"',
        ],
      });
      return;
    }

    // 4. Location / Showroom / Hours / Contact (EN / Tagalog / Bisaya)
    if (
      /location|where|address|branch|toril|polomolok|davao|map|hours|open|schedule|phone|hotline|contact|email|facebook|fb|saan|asan|asa\s*dapit|bukas|oras|numero|lokasyon/.test(
        lower
      )
    ) {
      pushBotReply({
        text: `Here are ${siteInfo.siteName || 'JMC CarMoto'}'s showroom details:`,
        bullets: [
          `Location: ${siteInfo.addressLine || 'Toril, Davao City & Polomolok, South Cotabato'}`,
          `Hours: ${siteInfo.operationalHours || 'Monday - Sunday, 8:00 AM - 7:00 PM PHT'}`,
          `Hotlines: ${siteInfo.contactPhone || '0976-590-7044 / 0926-590-1891'}`,
          `Email: ${siteInfo.contactEmail || 'jmccarmoto055@gmail.com'}`,
        ],
        actions: [
          {
            label: 'VIEW SHOWROOM MAP',
            icon: 'map',
            variant: 'primary',
            onClick: () => {
              setIsOpen(false);
              onScrollToMap();
            },
          },
          {
            label: 'BOOK SHOWROOM VISIT',
            icon: 'calendar_month',
            variant: 'secondary',
            onClick: () => {
              setIsOpen(false);
              onOpenBookVisit();
            },
          },
          {
            label: 'MESSAGE ON MESSENGER',
            icon: 'forum',
            variant: 'secondary',
            onClick: () => openMessengerChat(),
          },
        ],
      });
      return;
    }

    // 5. Book Viewing / Trade-In / Papers / Warranty
    if (
      /book|visit|test\s*ride|viewing|appointment|trade|swap|papers|or\/cr|orcr|warranty|financing|installment/.test(
        lower
      )
    ) {
      pushBotReply({
        text: `${siteInfo.siteName || 'JMC CarMoto'} buys, sells, and trades quality motorcycles & cars with complete OR/CR papers and physical showroom inspection.`,
        bullets: [
          '• Walk-ins and scheduled showroom viewings are welcome daily.',
          '• Bring your unit for Trade-In / Swap appraisal at Toril or Polomolok.',
          '• Ask our showroom team about cash deals, financing options, and freebies.',
        ],
        actions: [
          {
            label: 'BOOK A VIEWING',
            icon: 'calendar_month',
            variant: 'primary',
            onClick: () => {
              setIsOpen(false);
              onOpenBookVisit();
            },
          },
          {
            label: 'MESSAGE ON MESSENGER',
            icon: 'forum',
            variant: 'secondary',
            onClick: () =>
              openMessengerChat(
                `Hi ${siteInfo.siteName || 'JMC CarMoto'}! I'm messaging from your website about booking a viewing / trade-in.`
              ),
          },
        ],
      });
      return;
    }

    // 6. Favorites / Hearts / Saved Vehicles
    if (/favorite|favourites|heart|saved|wishlist|bookmark|my account|profile/.test(lower)) {
      pushBotReply({
        text: isSignedIn
          ? 'Tap the heart icon on any vehicle card to save it to your account shortlist. You can review all your saved units and bookings in your Profile!'
          : 'You can heart any vehicle even as a guest! When you Sign In or Create an Account, your saved vehicles automatically sync across devices.',
        actions: [
          {
            label: 'OPEN MY FAVORITES',
            icon: 'favorite',
            variant: 'primary',
            onClick: () => {
              setIsOpen(false);
              onOpenFavorites();
            },
          },
          ...(!isSignedIn
            ? [
                {
                  label: 'SIGN IN',
                  icon: 'login',
                  variant: 'secondary' as const,
                  onClick: () => {
                    setIsOpen(false);
                    onOpenAuth('login');
                  },
                },
              ]
            : []),
        ],
      });
      return;
    }

    // 7. Google Reviews
    if (/review|google\s*review|rating|feedback|rate/.test(lower)) {
      pushBotReply({
        text: `You can read verified buyer reviews on our Reviews page or leave a real Google Review for ${siteInfo.siteName || 'JMC CarMoto'} in 1 click!`,
        actions: [
          {
            label: 'REVIEW US ON GOOGLE',
            icon: 'star',
            variant: 'primary',
            onClick: () => openGoogleReviewPopup(siteInfo.googleReviewUrl, siteInfo.siteName, userEmail),
          },
        ],
      });
      return;
    }

    // 8. On Sale / Promo Units (EN / Tagalog / Bisaya)
    if (/on\s*sale|sale|promo|discount|deal|cheapest|affordable|lowest|mura|pinakamura|barato|pinakabarato/.test(lower)) {
      const saleUnits = vehicles.filter((v) => v.hasActiveSale);
      const list =
        saleUnits.length > 0
          ? saleUnits.slice(0, 4)
          : [...vehicles].sort((a, b) => a.numericPrice - b.numericPrice).slice(0, 4);
      pushBotReply({
        text:
          saleUnits.length > 0
            ? `Here are ${saleUnits.length} vehicle(s) currently ON SALE:`
            : 'Here are some of our most affordable units right now:',
        vehicles: list,
        actions: [
          {
            label: saleUnits.length > 0 ? 'VIEW ALL ON SALE' : 'BROWSE ALL VEHICLES',
            icon: 'local_offer',
            variant: 'primary',
            onClick: () => {
              setIsOpen(false);
              onBrowseCategory(saleUnits.length > 0 ? 'on-sale' : 'all');
            },
          },
        ],
      });
      return;
    }

    // 9. New Arrivals (EN / Tagalog / Bisaya)
    if (/new\s*arrival|latest|newest|fresh|just\s*arrived|bago|bag-o/.test(lower)) {
      const arrivals = vehicles.filter((v) => v.isNewArrival !== false).slice(0, 4);
      pushBotReply({
        text: `Here are the latest New Arrivals at ${siteInfo.siteName || 'JMC CarMoto'}:`,
        vehicles: arrivals,
        actions: [
          {
            label: 'VIEW ALL NEW ARRIVALS',
            icon: 'new_releases',
            variant: 'primary',
            onClick: () => {
              setIsOpen(false);
              onBrowseCategory('new-arrivals');
            },
          },
        ],
      });
      return;
    }

    // 10. Greetings (EN / Tagalog / Bisaya)
    if (/^(hi|hello|hey|yo|kumusta|kamusta|musta|magandang\s*(umaga|hapon|gabi)|maayong\s*(buntag|hapon|gabii)|good\s*(morning|afternoon|evening)|sup)\b/.test(lower)) {
      pushBotReply({
        text: `Hello! Welcome to ${siteInfo.siteName || 'JMC CarMoto'}. What are you looking for today? You can type any bike/car name (like "NMAX", "Sniper", "Civic") or tap HELP for quick guides.`,
        actions: [
          {
            label: 'BROWSE MOTORS',
            icon: 'two_wheeler',
            variant: 'primary',
            onClick: () => {
              setIsOpen(false);
              onBrowseCategory('motors');
            },
          },
          {
            label: 'BROWSE CARS & 4X4',
            icon: 'directions_car',
            variant: 'secondary',
            onClick: () => {
              setIsOpen(false);
              onBrowseCategory('cars');
            },
          },
        ],
      });
      return;
    }

    // 11. Live Website Vehicle Search (supports brand, model, category, and "under 100k" budget filters)
    const budgetCeiling = parseBudgetCeiling(lower);
    const stopWords = new Set([
      'show',
      'me',
      'find',
      'search',
      'looking',
      'for',
      'want',
      'need',
      'do',
      'you',
      'have',
      'any',
      'a',
      'an',
      'the',
      'is',
      'are',
      'available',
      'price',
      'of',
      'how',
      'much',
      'under',
      'below',
      'less',
      'than',
      'budget',
      'php',
      'pesos',
      'unit',
      'units',
      'vehicle',
      'vehicles',
    ]);

    const tokens = lower
      .replace(/[^a-z0-9\s]/g, ' ')
      .split(/\s+/)
      .filter((t) => t.length >= 2 && !stopWords.has(t) && !/^\d+k?$/.test(t));

    const wantsCars = /\b(car|cars|suv|pickup|4x4|sedan|van|truck|kotse|sasakyan|sakyanan|awto)\b/.test(lower);
    const wantsScooters = /\b(scooter|scooters|automatic|maxi|iskuter)\b/.test(lower);
    const wantsSuperbikes = /\b(superbike|superbikes|big\s*bike|bigbike|sportbike|sport)\b/.test(lower);
    const wantsMotors = /\b(motor|motors|motorcycle|motorcycles|bike|bikes|underbone|clutch|motorsiklo)\b/.test(lower);

    let matches = vehicles.filter((v) => {
      if (budgetCeiling !== null && v.numericPrice > budgetCeiling) return false;
      if (wantsCars && v.categoryKey !== 'cars') return false;
      if (wantsScooters && v.categoryKey !== 'scooters') return false;
      if (wantsSuperbikes && v.categoryKey !== 'superbikes') return false;
      if (wantsMotors && !wantsCars && v.categoryKey === 'cars') return false;

      if (tokens.length === 0) {
        return budgetCeiling !== null || wantsCars || wantsScooters || wantsSuperbikes || wantsMotors;
      }

      const haystack = `${v.brand} ${v.name} ${v.categoryBadge} ${v.categoryKey}`.toLowerCase();
      return tokens.some((tok) => haystack.includes(tok));
    });

    if (budgetCeiling !== null) {
      matches = matches.sort((a, b) => b.numericPrice - a.numericPrice);
    }

    if (matches.length > 0) {
      const topMatches = matches.slice(0, 4);
      const budgetNote =
        budgetCeiling !== null ? ` under ₱${budgetCeiling.toLocaleString('en-PH')}` : '';
      pushBotReply({
        text: `I found ${matches.length} matching vehicle(s)${budgetNote} for "${q}":`,
        vehicles: topMatches,
        actions: [
          {
            label: `VIEW ALL IN CATALOG (${matches.length})`,
            icon: 'search',
            variant: 'primary',
            onClick: () => {
              setIsOpen(false);
              if (tokens.length > 0) {
                onSearchCatalog(tokens.join(' '));
              } else if (wantsCars) {
                onBrowseCategory('cars');
              } else if (wantsScooters) {
                onBrowseCategory('scooters');
              } else if (wantsSuperbikes) {
                onBrowseCategory('superbikes');
              } else {
                onBrowseCategory('motors');
              }
            },
          },
        ],
      });
      return;
    }

    // 12. Smart fallback
    pushBotReply({
      text: `I couldn't find an exact match for "${q}". You can search the full catalog, or tap HELP for guides on Forgot Password, Account Creation, Showroom Location, and Booking!`,
      actions: [
        {
          label: 'SEARCH FULL CATALOG',
          icon: 'search',
          variant: 'primary',
          onClick: () => {
            setIsOpen(false);
            onSearchCatalog(q);
          },
        },
        {
          label: 'OPEN HELP TOPICS',
          icon: 'help',
          variant: 'secondary',
          onClick: () => setShowHelpMenu(true),
        },
        {
          label: 'ASK ON MESSENGER ↗',
          icon: 'forum',
          variant: 'secondary',
          onClick: () =>
            openMessengerChat(
              `Hi ${siteInfo.siteName || 'JMC CarMoto'}! I'm messaging from your website regarding: "${q}"`
            ),
        },
      ],
    });
  };

  const mapSuggestedActionToButtons = (
    suggestedAction: string | undefined,
    originalQuery: string
  ): ChatActionButton[] => {
    switch (suggestedAction) {
      case 'forgot_password':
        return [
          {
            label: 'OPEN SIGN IN / FORGOT PASSWORD',
            icon: 'lock_reset',
            variant: 'primary',
            onClick: () => {
              setIsOpen(false);
              onOpenAuth('login');
            },
          },
        ];
      case 'register':
        return [
          {
            label: 'CREATE ACCOUNT NOW',
            icon: 'person_add',
            variant: 'primary',
            onClick: () => {
              setIsOpen(false);
              onOpenAuth('register');
            },
          },
        ];
      case 'map':
        return [
          {
            label: 'VIEW SHOWROOM MAP',
            icon: 'map',
            variant: 'primary',
            onClick: () => {
              setIsOpen(false);
              onScrollToMap();
            },
          },
          {
            label: 'MESSAGE ON MESSENGER ↗',
            icon: 'forum',
            variant: 'secondary',
            onClick: () => openMessengerChat(),
          },
        ];
      case 'book_visit':
        return [
          {
            label: 'BOOK SHOWROOM VISIT',
            icon: 'calendar_month',
            variant: 'primary',
            onClick: () => {
              setIsOpen(false);
              onOpenBookVisit();
            },
          },
          {
            label: 'MESSAGE ON MESSENGER ↗',
            icon: 'forum',
            variant: 'secondary',
            onClick: () => openMessengerChat(),
          },
        ];
      case 'messenger':
        return [
          {
            label: 'OPEN JMC MESSENGER ↗',
            icon: 'forum',
            variant: 'primary',
            onClick: () =>
              openMessengerChat(
                `Hi ${siteInfo.siteName || 'JMC CarMoto'}! I'm messaging from your website: "${originalQuery}"`
              ),
          },
        ];
      case 'favorites':
        return [
          {
            label: 'OPEN MY FAVORITES',
            icon: 'favorite',
            variant: 'primary',
            onClick: () => {
              setIsOpen(false);
              onOpenFavorites();
            },
          },
        ];
      case 'google_review':
        return [
          {
            label: 'REVIEW US ON GOOGLE',
            icon: 'star',
            variant: 'primary',
            onClick: () =>
              openGoogleReviewPopup(siteInfo.googleReviewUrl, siteInfo.siteName, userEmail),
          },
        ];
      case 'on_sale':
        return [
          {
            label: 'VIEW ALL ON SALE',
            icon: 'local_offer',
            variant: 'primary',
            onClick: () => {
              setIsOpen(false);
              onBrowseCategory('on-sale');
            },
          },
        ];
      case 'new_arrivals':
        return [
          {
            label: 'VIEW NEW ARRIVALS',
            icon: 'new_releases',
            variant: 'primary',
            onClick: () => {
              setIsOpen(false);
              onBrowseCategory('new-arrivals');
            },
          },
        ];
      case 'browse_motors':
        return [
          {
            label: 'BROWSE MOTORCYCLES',
            icon: 'two_wheeler',
            variant: 'primary',
            onClick: () => {
              setIsOpen(false);
              onBrowseCategory('motors');
            },
          },
        ];
      case 'browse_cars':
        return [
          {
            label: 'BROWSE CARS & 4X4',
            icon: 'directions_car',
            variant: 'primary',
            onClick: () => {
              setIsOpen(false);
              onBrowseCategory('cars');
            },
          },
        ];
      default:
        return [];
    }
  };

  const handleSend = async (textToSend?: string) => {
    const clean = (textToSend ?? inputText).trim();
    if (!clean || isBotTyping) return;
    setShowHelpMenu(false);
    const nextUserMsg: ChatMessage = {
      id: `usr-${Date.now()}`,
      sender: 'user',
      text: clean,
      timestamp: formatNowTime(),
    };
    const recentHistory = messages.slice(-5).map((m) => ({
      sender: m.sender,
      text: m.text,
    }));
    setMessages((prev) => [...prev, nextUserMsg]);
    setInputText('');
    setIsBotTyping(true);

    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({
          message: clean,
          history: recentHistory,
        }),
      });
      if (res.ok) {
        const data = (await res.json()) as {
          aiAvailable?: boolean;
          reply?: string;
          matchedVehicleIds?: string[];
          suggestedAction?: string;
        };
        if (data.aiAvailable && data.reply) {
          const matchedVehicles = Array.isArray(data.matchedVehicleIds)
            ? data.matchedVehicleIds
                .map((id) => vehicles.find((v) => v.id === id))
                .filter((v): v is ChatBotVehicle => Boolean(v))
            : [];
          const actions = mapSuggestedActionToButtons(data.suggestedAction, clean);
          pushBotReply({
            text: data.reply,
            vehicles: matchedVehicles.length > 0 ? matchedVehicles : undefined,
            actions: actions.length > 0 ? actions : undefined,
          });
          return;
        }
      }
      // Graceful fallback to local multilingual bot if AI is unavailable
      buildReplyForQuery(clean);
    } catch {
      buildReplyForQuery(clean);
    } finally {
      setIsBotTyping(false);
    }
  };

  const quickHelpTopics = [
    { label: 'Forgot Password', query: 'How do I reset my forgot password?', icon: 'lock_reset' },
    { label: 'Create Account', query: 'How do I create an account?', icon: 'person_add' },
    { label: 'On Sale Units', query: 'Show me on sale vehicles', icon: 'local_offer' },
    { label: 'Showroom & Hours', query: 'Where is the showroom location and hours?', icon: 'location_on' },
    { label: 'Trade-In & Viewing', query: 'How do I book a viewing or trade-in?', icon: 'calendar_month' },
    { label: 'Chat on Messenger', query: 'I want to talk to a real person on Messenger', icon: 'forum' },
  ];

  return (
    <div className="fixed bottom-4 right-4 sm:bottom-5 sm:right-5 z-[85] flex flex-col items-end">
      {/* Chat Window */}
      {isOpen && (
        <div
          role="dialog"
          aria-label={`${siteInfo.siteName || 'JMC CarMoto'} Assistant Chat`}
          className="mb-3 w-[350px] sm:w-[392px] max-w-[calc(100vw-24px)] h-[520px] max-h-[calc(100dvh-96px)] bg-[#FFFFFF] border-2 border-[#111111] shadow-[6px_6px_0px_#111111] flex flex-col overflow-hidden moto-modal-spring"
        >
          {/* Dark Motorsport Header */}
          <div className="bg-[#111111] text-white px-4 py-3 flex items-center justify-between gap-2 border-b-2 border-primary-container shrink-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 bg-primary-container text-white flex items-center justify-center shrink-0">
                <span className="material-symbols-outlined text-[19px]">smart_toy</span>
              </div>
              <div className="min-w-0">
                <div className="font-anton text-[17px] uppercase tracking-wide leading-none truncate">
                  {siteInfo.siteName || 'JMC CARMOTO'} BOT
                </div>
                <div className="flex items-center gap-1.5 font-space text-[9px] font-bold uppercase tracking-widest text-[#A1A1AA] mt-0.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 inline-block" />
                  <span>AI ASSISTANT • EN / FIL / BIS</span>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => setShowHelpMenu((prev) => !prev)}
                className={`px-2.5 py-1 font-space text-[9.5px] font-extrabold uppercase tracking-wider border transition-colors flex items-center gap-1 cursor-pointer ${
                  showHelpMenu
                    ? 'bg-primary-container border-primary-container text-white'
                    : 'bg-white/10 hover:bg-primary-container border-white/20 text-white'
                }`}
                title="Toggle Help Topics"
              >
                <span className="material-symbols-outlined text-[13px]">help</span>
                <span>HELP</span>
              </button>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                aria-label="Close chat assistant"
                className="text-[#A1A1AA] hover:text-white p-1 transition-colors cursor-pointer"
              >
                <span className="material-symbols-outlined text-[19px]">close</span>
              </button>
            </div>
          </div>

          {/* Collapsible Help Topics Drawer */}
          {showHelpMenu && (
            <div className="bg-[#FAFAFA] border-b border-[#E5E7EB] p-3 shrink-0 space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-space text-[9.5px] font-extrabold uppercase tracking-wider text-[#111111]">
                  WEBSITE HELP TOPICS
                </span>
                <button
                  type="button"
                  onClick={() => setShowHelpMenu(false)}
                  className="font-space text-[9px] font-bold uppercase text-[#71717A] hover:text-[#111111] cursor-pointer"
                >
                  HIDE ✕
                </button>
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {quickHelpTopics.map((topic) => (
                  <button
                    key={topic.label}
                    type="button"
                    onClick={() => handleSend(topic.query)}
                    className="px-2.5 py-2 bg-white hover:bg-[#111111] hover:text-white border border-[#D4D4D8] text-[#111111] font-space text-[9.5px] font-bold uppercase tracking-wider flex items-center gap-1.5 text-left transition-colors cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-[14px] text-primary-container shrink-0">
                      {topic.icon}
                    </span>
                    <span className="truncate">{topic.label}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Messages Feed */}
          <div
            ref={scrollRef}
            className="flex-1 overflow-y-auto p-3.5 space-y-3 bg-[#F4F4F5]"
          >
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex flex-col ${msg.sender === 'user' ? 'items-end' : 'items-start'}`}
              >
                <div
                  className={`max-w-[90%] px-3.5 py-2.5 text-[12.5px] font-hanken leading-relaxed ${
                    msg.sender === 'user'
                      ? 'bg-[#111111] text-white'
                      : 'bg-white border border-[#E5E7EB] text-[#111111]'
                  }`}
                >
                  <p>{msg.text}</p>

                  {msg.bullets && msg.bullets.length > 0 && (
                    <ul className="mt-2 space-y-1 text-[12px] text-[#3F3F46]">
                      {msg.bullets.map((b, i) => (
                        <li key={i}>{b}</li>
                      ))}
                    </ul>
                  )}

                  {msg.vehicles && msg.vehicles.length > 0 && (
                    <div className="mt-2.5 space-y-2">
                      {msg.vehicles.map((v) => (
                        <button
                          key={v.id}
                          type="button"
                          onClick={() => {
                            setIsOpen(false);
                            onSelectVehicle(v.id);
                          }}
                          className="w-full flex items-center gap-2.5 p-2 bg-[#FAFAFA] hover:bg-[#F4F4F5] border border-[#E5E7EB] hover:border-[#111111] text-left transition-colors cursor-pointer"
                        >
                          <img
                            src={v.image}
                            alt={`${v.brand} ${v.name}`}
                            className="w-14 h-11 object-cover bg-white border border-[#E5E7EB] shrink-0"
                          />
                          <div className="min-w-0 flex-1">
                            <div className="font-space text-[9.5px] font-extrabold uppercase text-[#52525B] truncate">
                              {v.brand}
                            </div>
                            <div className="font-hanken text-[12px] font-bold text-[#111111] truncate">
                              {v.name}
                            </div>
                            <div className="font-space text-[11px] font-extrabold text-primary-container tabular-nums">
                              {v.price}
                            </div>
                          </div>
                          <span className="material-symbols-outlined text-[16px] text-[#71717A] shrink-0">
                            chevron_right
                          </span>
                        </button>
                      ))}
                    </div>
                  )}

                  {msg.actions && msg.actions.length > 0 && (
                    <div className="mt-2.5 flex flex-wrap gap-1.5">
                      {msg.actions.map((act, i) => (
                        <button
                          key={i}
                          type="button"
                          onClick={act.onClick}
                          className={`px-2.5 py-1.5 font-space text-[9.5px] font-extrabold uppercase tracking-wider flex items-center gap-1 transition-colors cursor-pointer ${
                            act.variant === 'secondary'
                              ? 'bg-[#F4F4F5] hover:bg-[#E4E4E7] border border-[#D4D4D8] text-[#111111]'
                              : 'bg-primary-container hover:bg-[#111111] text-white'
                          }`}
                        >
                          {act.icon && (
                            <span className="material-symbols-outlined text-[13px]">
                              {act.icon}
                            </span>
                          )}
                          <span>{act.label}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
                <span className="font-space text-[8.5px] text-[#71717A] uppercase mt-0.5 px-1">
                  {msg.timestamp}
                </span>
              </div>
            ))}
            {isBotTyping && (
              <div className="flex items-start">
                <div className="px-3.5 py-2.5 bg-white border border-[#E5E7EB] text-[#52525B] font-space text-[10.5px] font-bold uppercase tracking-wider flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-primary-container animate-ping" />
                  <span>THINKING...</span>
                </div>
              </div>
            )}
          </div>

          {/* Quick Suggestion Chips */}
          <div className="px-3 py-2 bg-white border-t border-[#E5E7EB] flex items-center gap-1.5 overflow-x-auto no-scrollbar shrink-0">
            {[
              { label: 'Messenger', query: 'Message JMC on Messenger' },
              { label: 'Forgot Password', query: 'How do I reset my forgot password?' },
              { label: 'On Sale', query: 'Show me on sale vehicles' },
              { label: 'Scooters', query: 'Show me scooters' },
              { label: 'Location', query: 'Showroom location and hours' },
            ].map((chip) => (
              <button
                key={chip.label}
                type="button"
                onClick={() => handleSend(chip.query)}
                className="px-2.5 py-1 bg-[#F4F4F5] hover:bg-[#111111] hover:text-white border border-[#E5E7EB] font-space text-[9.5px] font-bold uppercase tracking-wider text-[#3F3F46] whitespace-nowrap transition-colors cursor-pointer shrink-0"
              >
                {chip.label}
              </button>
            ))}
          </div>

          {/* Input Bar */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSend();
            }}
            className="p-2.5 bg-white border-t border-[#E5E7EB] flex items-center gap-2 shrink-0"
          >
            <input
              ref={inputRef}
              type="text"
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              placeholder="Search vehicles or ask for help..."
              maxLength={160}
              className="flex-1 h-10 px-3 bg-[#F9FAFB] border border-[#D4D4D8] focus:border-[#111111] focus:outline-none font-hanken text-[13px] text-[#111111]"
            />
            <button
              type="submit"
              disabled={!inputText.trim()}
              aria-label="Send message"
              className="h-10 px-3.5 bg-[#111111] hover:bg-primary-container disabled:opacity-40 text-white font-space text-[10.5px] font-extrabold uppercase tracking-wider flex items-center justify-center transition-colors cursor-pointer shrink-0"
            >
              <span className="material-symbols-outlined text-[18px]">send</span>
            </button>
          </form>
        </div>
      )}

      {/* Floating Launcher Button */}
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-label={isOpen ? 'Close assistant chat' : 'Open JMC CarMoto Help & Chat Bot'}
        className="h-12 sm:h-13 px-4 rounded-full bg-[#111111] hover:bg-primary-container text-white border-2 border-primary-container shadow-[0_8px_24px_rgba(0,0,0,0.35)] flex items-center gap-2 transition-all cursor-pointer group"
      >
        <span className="material-symbols-outlined text-[22px] text-white">
          {isOpen ? 'close' : 'chat'}
        </span>
        <span className="font-space text-[11px] font-extrabold uppercase tracking-widest">
          {isOpen ? 'CLOSE' : 'HELP & CHAT'}
        </span>
      </button>
    </div>
  );
};
