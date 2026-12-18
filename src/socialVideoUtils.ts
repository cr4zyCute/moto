export type SocialPlatform = 'youtube' | 'tiktok' | 'instagram' | 'facebook' | 'direct' | 'external';

export interface ParsedSocialVideo {
  platform: SocialPlatform;
  platformLabel: string;
  embedUrl: string | null;
  originalUrl: string;
  isDirectVideo: boolean;
}

export function parseSocialVideoUrl(rawUrl: string, muted = true): ParsedSocialVideo {
  const url = (rawUrl || '').trim();
  if (!url) {
    return {
      platform: 'external',
      platformLabel: 'LINK',
      embedUrl: null,
      originalUrl: '',
      isDirectVideo: false,
    };
  }

  // Direct video files or local /videos/ assets
  if (
    url.startsWith('/videos/') ||
    url.startsWith('/uploads/') && /\.(mp4|webm|ogg|mov|m4v)(\?.*)?$/i.test(url) ||
    /\.(mp4|webm|ogg|mov|m4v)(\?.*)?$/i.test(url)
  ) {
    return {
      platform: 'direct',
      platformLabel: 'VIDEO',
      embedUrl: url,
      originalUrl: url,
      isDirectVideo: true,
    };
  }

  // YouTube (Shorts, Watch, youtu.be, Embed)
  const ytMatch = url.match(
    /(?:youtube\.com\/(?:shorts\/|embed\/|watch\?(?:.*&)?v=)|youtu\.be\/)([A-Za-z0-9_-]{6,})/i
  );
  if (ytMatch && ytMatch[1]) {
    const videoId = ytMatch[1];
    const muteParam = muted ? '1' : '0';
    return {
      platform: 'youtube',
      platformLabel: 'YOUTUBE',
      embedUrl: `https://www.youtube.com/embed/${videoId}?autoplay=1&mute=${muteParam}&loop=1&playlist=${videoId}&controls=1&playsinline=1&rel=0`,
      originalUrl: url,
      isDirectVideo: false,
    };
  }

  // TikTok (standard video URL or embed URL)
  const tiktokMatch = url.match(/tiktok\.com\/(?:@[^/]+\/video|embed\/v2|player\/v1)\/(\d+)/i);
  if (tiktokMatch && tiktokMatch[1]) {
    const videoId = tiktokMatch[1];
    return {
      platform: 'tiktok',
      platformLabel: 'TIKTOK',
      embedUrl: `https://www.tiktok.com/embed/v2/${videoId}`,
      originalUrl: url,
      isDirectVideo: false,
    };
  }
  if (/tiktok\.com/i.test(url)) {
    return {
      platform: 'tiktok',
      platformLabel: 'TIKTOK',
      embedUrl: null,
      originalUrl: url,
      isDirectVideo: false,
    };
  }

  // Instagram Reels / Posts
  const igMatch = url.match(/instagram\.com\/(?:reel|reels|p)\/([A-Za-z0-9_-]+)/i);
  if (igMatch && igMatch[1]) {
    const shortcode = igMatch[1];
    return {
      platform: 'instagram',
      platformLabel: 'INSTAGRAM',
      embedUrl: `https://www.instagram.com/reel/${shortcode}/embed/`,
      originalUrl: url,
      isDirectVideo: false,
    };
  }
  if (/instagram\.com/i.test(url)) {
    return {
      platform: 'instagram',
      platformLabel: 'INSTAGRAM',
      embedUrl: null,
      originalUrl: url,
      isDirectVideo: false,
    };
  }

  // Facebook Reels / Watch / Videos
  if (/facebook\.com\/(?:reel\/|watch\/|.*\/videos\/)/i.test(url)) {
    return {
      platform: 'facebook',
      platformLabel: 'FACEBOOK',
      embedUrl: `https://www.facebook.com/plugins/video.php?href=${encodeURIComponent(
        url
      )}&show_text=false&autoplay=true&muted=${muted ? '1' : '0'}`,
      originalUrl: url,
      isDirectVideo: false,
    };
  }
  if (/fb\.watch|facebook\.com/i.test(url)) {
    return {
      platform: 'facebook',
      platformLabel: 'FACEBOOK',
      embedUrl: null,
      originalUrl: url,
      isDirectVideo: false,
    };
  }

  return {
    platform: 'external',
    platformLabel: 'SOCIAL',
    embedUrl: null,
    originalUrl: url,
    isDirectVideo: false,
  };
}
