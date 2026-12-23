const SITE_LOGOS = [
  {
    hosts: ["mail.google.com"],
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="24" height="24"><path fill="#EA4335" d="M2 6.5A2.5 2.5 0 0 1 4.5 4h.6L12 9.4 18.9 4h.6A2.5 2.5 0 0 1 22 6.5v11a2.5 2.5 0 0 1-2.5 2.5h-1.8V9.2L12 13.7 6.3 9.2V20H4.5A2.5 2.5 0 0 1 2 17.5z"/><path fill="#4285F4" d="M2 6.5V17.5A2.5 2.5 0 0 0 4.5 20h1.8V9.2L2 5.9z"/><path fill="#34A853" d="M22 6.5V17.5a2.5 2.5 0 0 1-2.5 2.5h-1.8V9.2L22 5.9z"/><path fill="#C5221F" d="M6.3 9.2L2 5.9A2.5 2.5 0 0 1 4.5 4h.6L12 9.4z"/></svg>`,
  },
  {
    hosts: ["calendar.google.com"],
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="24" height="24"><rect x="3" y="4" width="18" height="17" rx="3" fill="#fff"/><path fill="#4285F4" d="M6 4h12a3 3 0 0 1 3 3v2H3V7a3 3 0 0 1 3-3z"/><path fill="#34A853" d="M21 16v2a3 3 0 0 1-3 3h-2v-5z"/><path fill="#FBBC05" d="M3 16h5v5H6a3 3 0 0 1-3-3z"/><path fill="#EA4335" d="M8 21h8v-5H8z" opacity=".15"/><text x="12" y="16.8" text-anchor="middle" font-family="Arial,sans-serif" font-size="8.5" font-weight="800" fill="#1A73E8">31</text></svg>`,
  },
  {
    hosts: ["docs.google.com"],
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="24" height="24"><path fill="#4285F4" d="M6 2h8l5 5v13a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2z"/><path fill="#A1C2FA" d="M14 2l5 5h-5z"/><rect x="7.5" y="11" width="9" height="1.6" rx=".8" fill="#fff"/><rect x="7.5" y="14" width="9" height="1.6" rx=".8" fill="#fff"/><rect x="7.5" y="17" width="6" height="1.6" rx=".8" fill="#fff"/></svg>`,
  },
  {
    hosts: ["sheets.google.com"],
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="24" height="24"><path fill="#0F9D58" d="M6 2h8l5 5v13a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2z"/><path fill="#87CEAC" d="M14 2l5 5h-5z"/><rect x="7.2" y="11" width="9.6" height="7" rx="1" fill="none" stroke="#fff" stroke-width="1.3"/><line x1="7.2" y1="14.5" x2="16.8" y2="14.5" stroke="#fff" stroke-width="1.2"/><line x1="12" y1="11" x2="12" y2="18" stroke="#fff" stroke-width="1.2"/></svg>`,
  },
  {
    hosts: ["drive.google.com"],
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="24" height="24"><path fill="#0F9D58" d="M8.5 3.5h7L12 9.5l-3.5 6H2l6.5-12z"/><path fill="#4285F4" d="M8.5 15.5h13.5l-3 5H5.5l3-5z"/><path fill="#FBBC05" d="M15.5 3.5L22 15.5h-6.5l-3.5-6 3.5-6z"/></svg>`,
  },
  {
    hosts: ["maps.google.com", "google.com/maps"],
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="24" height="24"><path fill="#34A853" d="M12 22s7-6.3 7-12a7 7 0 0 0-14 0c0 5.7 7 12 7 12z"/><path fill="#4285F4" d="M12 3a7 7 0 0 0-7 7h14a7 7 0 0 0-7-7z"/><path fill="#FBBC05" d="M5 10c0 2.6 1.5 5.4 3.5 7.9L12 10H5z"/><path fill="#EA4335" d="M12 3a7 7 0 0 0-5.4 2.5L12 10V3z"/><circle cx="12" cy="10" r="3" fill="#fff"/></svg>`,
  },
  {
    hosts: ["youtube.com", "youtu.be"],
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="24" height="24"><rect x="2" y="5" width="20" height="14" rx="4.5" fill="#FF0000"/><path fill="#fff" d="M10 9l5.5 3-5.5 3z"/></svg>`,
  },
  {
    hosts: ["github.com"],
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="24" height="24"><path fill="currentColor" d="M12 2a10 10 0 0 0-3.16 19.49c.5.09.68-.22.68-.48v-1.7c-2.78.6-3.37-1.18-3.37-1.18-.45-1.15-1.11-1.46-1.11-1.46-.91-.62.07-.6.07-.6 1 .07 1.53 1.03 1.53 1.03.89 1.52 2.34 1.08 2.91.83.09-.65.35-1.09.63-1.34-2.22-.25-4.56-1.11-4.56-4.95 0-1.09.39-1.99 1.03-2.69-.1-.25-.45-1.27.1-2.65 0 0 .84-.27 2.75 1.03a9.5 9.5 0 0 1 5 0c1.91-1.3 2.75-1.03 2.75-1.03.55 1.38.2 2.4.1 2.65.64.7 1.03 1.6 1.03 2.69 0 3.85-2.34 4.7-4.57 4.94.36.31.68.92.68 1.85v2.75c0 .27.18.58.69.48A10 10 0 0 0 12 2z"/></svg>`,
    themeAware: true,
  },
  {
    hosts: ["x.com", "twitter.com"],
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="22" height="22"><path fill="currentColor" d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/></svg>`,
    themeAware: true,
  },
  {
    hosts: ["reddit.com"],
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="24" height="24"><circle cx="12" cy="12" r="10" fill="#FF4500"/><circle cx="12" cy="13.2" r="5" fill="#fff"/><circle cx="10.2" cy="12.8" r=".8" fill="#FF4500"/><circle cx="13.8" cy="12.8" r=".8" fill="#FF4500"/><path fill="none" stroke="#FF4500" stroke-width="1" stroke-linecap="round" d="M10 15.2c1.1.8 2.9.8 4 0"/><circle cx="16.2" cy="7.8" r="1.1" fill="#fff"/><path fill="none" stroke="#fff" stroke-width="1" d="M12 8.2l1.2-2.6 2 .6"/></svg>`,
  },
  {
    hosts: ["linkedin.com"],
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="24" height="24"><rect x="2" y="2" width="20" height="20" rx="4" fill="#0A66C2"/><path fill="#fff" d="M7.5 10h2v7h-2zM8.5 6.8a1.2 1.2 0 1 1 0 2.4 1.2 1.2 0 0 1 0-2.4zm3 3.2h1.9v1c.4-.7 1.2-1.2 2.2-1.2 2 0 2.9 1.3 2.9 3.4V17h-2v-3.4c0-1-.4-1.7-1.3-1.7-.9 0-1.5.6-1.5 1.7V17h-2.2z"/></svg>`,
  },
  {
    hosts: ["spotify.com"],
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="24" height="24"><circle cx="12" cy="12" r="10" fill="#1DB954"/><path fill="none" stroke="#111" stroke-width="1.6" stroke-linecap="round" d="M7.2 9.4c3.4-1 7-.7 9.8.8M7.8 12.6c2.8-.8 5.8-.5 8.1.7M8.4 15.5c2.2-.5 4.6-.3 6.5.6"/></svg>`,
  },
  {
    hosts: ["discord.com"],
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="24" height="24"><rect x="2" y="2" width="20" height="20" rx="5" fill="#5865F2"/><path fill="#fff" d="M16.9 8.2a12 12 0 0 0-3-.9l-.4.8a10 10 0 0 0-3 0l-.4-.8a12 12 0 0 0-3 .9C5.4 10.7 5 13.2 5.2 15.6a12 12 0 0 0 3.7 1.8l.8-1.2a8 8 0 0 1-1.3-.6l.3-.3a8.8 8.8 0 0 0 7.6 0l.3.3a8 8 0 0 1-1.3.6l.8 1.2a12 12 0 0 0 3.7-1.8c.2-2.7-.3-5.2-1.9-7.4zM9.7 14.1a1.1 1.1 0 1 1 0-2.2 1.1 1.1 0 0 1 0 2.2zm4.6 0a1.1 1.1 0 1 1 0-2.2 1.1 1.1 0 0 1 0 2.2z"/></svg>`,
  },
  {
    hosts: ["notion.so"],
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="24" height="24"><rect x="3" y="3" width="18" height="18" rx="3.5" fill="#fff" stroke="#111" stroke-width="1"/><path fill="#111" d="M8 7.5h2l4.2 6.3V7.5h2V16.5h-2L10 10.2v6.3H8z"/></svg>`,
  },
  {
    hosts: ["figma.com"],
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="24" height="24"><path fill="#F24E1E" d="M8 4h4v5H8a2.5 2.5 0 0 1 0-5z"/><path fill="#FF7262" d="M12 4h4a2.5 2.5 0 0 1 0 5h-4z"/><path fill="#A259FF" d="M8 9h4v5H8a2.5 2.5 0 0 1 0-5z"/><circle cx="14.5" cy="11.5" r="2.5" fill="#1ABCFE"/><path fill="#0ACF83" d="M8 14h4v2.5A2.5 2.5 0 1 1 8 14z"/></svg>`,
  },
  {
    hosts: ["chatgpt.com", "openai.com"],
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="24" height="24"><circle cx="12" cy="12" r="10" fill="#10A37F"/><path fill="none" stroke="#fff" stroke-width="1.5" d="M12 7a2.8 2.8 0 0 1 2.7 2M16.4 10a2.8 2.8 0 0 1-.4 3.3M15 15.6a2.8 2.8 0 0 1-3.3.9M10 16.4a2.8 2.8 0 0 1-2.4-2.5M7.6 12a2.8 2.8 0 0 1 1.3-3M10 7.6a2.8 2.8 0 0 1 2-.6"/></svg>`,
  },
  {
    hosts: ["netflix.com"],
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="24" height="24"><rect x="2" y="2" width="20" height="20" rx="4" fill="#111"/><path fill="#E50914" d="M7.5 5h3l3 8.8V5h3v14h-3l-3-8.8V19h-3z"/></svg>`,
  },
  {
    hosts: ["whatsapp.com", "web.whatsapp.com"],
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="24" height="24"><path fill="#25D366" d="M12 2a9.6 9.6 0 0 0-8.2 14.6L2.5 21.5l5-1.3A9.6 9.6 0 1 0 12 2z"/><path fill="#fff" d="M9.4 7.7c-.2-.4-.4-.4-.6-.4h-.5c-.2 0-.5.1-.7.4-.2.3-.9.9-.9 2.2s.9 2.5 1.1 2.7c.1.2 1.8 2.9 4.5 3.9 2.2.9 2.7.7 3.2.6.5-.1 1.5-.6 1.7-1.2.2-.6.2-1.1.1-1.2l-.6-.3-1.6-.8c-.2-.1-.4-.1-.6.1l-.7.9c-.1.2-.3.2-.5.1a7.4 7.4 0 0 1-2.2-1.4 8.3 8.3 0 0 1-1.5-1.9c-.2-.3 0-.4.1-.5l.5-.6.2-.4v-.4z"/></svg>`,
  },
  {
    hosts: ["stackoverflow.com"],
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="24" height="24"><path fill="#BCBBBB" d="M18 19v-5h1.8v6.8H4.2V14H6v5z"/><path fill="#F48024" d="M7.6 17.2h8.8v-1.7H7.6zm.3-3.5l8.5 1.8.4-1.7-8.5-1.8zm1.2-3.5l7.9 3.6.7-1.5-7.9-3.6zm2.4-3.3l6.6 5.5 1.1-1.3-6.6-5.5zm3.4-2.8l4.9 7 1.4-1-4.9-7z"/></svg>`,
  },
  {
    hosts: ["instagram.com"],
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="24" height="24"><defs><linearGradient id="ig" x1="0" y1="1" x2="1" y2="0"><stop offset="0%" stop-color="#F58529"/><stop offset="50%" stop-color="#DD2A7B"/><stop offset="100%" stop-color="#8134AF"/></linearGradient></defs><rect x="2.5" y="2.5" width="19" height="19" rx="5.5" fill="url(#ig)"/><circle cx="12" cy="12" r="4.2" fill="none" stroke="#fff" stroke-width="1.8"/><circle cx="17.2" cy="6.8" r="1.2" fill="#fff"/></svg>`,
  },
  {
    hosts: ["amazon.com", "amazon.in"],
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="24" height="24"><rect x="2" y="2" width="20" height="20" rx="4.5" fill="#232F3E"/><text x="12" y="14.5" text-anchor="middle" font-family="Arial,sans-serif" font-size="11" font-weight="800" fill="#fff">a</text><path fill="none" stroke="#FF9900" stroke-width="1.7" stroke-linecap="round" d="M6.8 16.5c3.4 2 7 2 10.4-.2"/></svg>`,
  },
];

/**
 * Resolve a built-in brand SVG logo for well-known sites so services like
 * Mail, Calendar, Docs, and GitHub display sharp, distinct logos offline.
 */
export function getBuiltInSiteLogo(url) {
  try {
    const parsed = new URL(url);
    const host = parsed.hostname.replace(/^www\./, "").toLowerCase();
    const hostPath = `${host}${parsed.pathname.toLowerCase()}`;

    for (const entry of SITE_LOGOS) {
      if (entry.hosts.some((pattern) => host === pattern || host.endsWith(`.${pattern}`) || hostPath.startsWith(pattern))) {
        return entry.svg;
      }
    }
  } catch {
    return null;
  }
  return null;
}

/**
 * Ordered real-logo URL candidates for custom domains without a built-in SVG.
 * Tries the site's own high-res icon first, then reliable favicon proxies.
 */
export function getFaviconCandidates(url) {
  try {
    const parsed = new URL(url);
    const origin = parsed.origin;
    const host = parsed.hostname;
    return [
      `https://www.google.com/s2/favicons?domain=${encodeURIComponent(host)}&sz=128`,
      `https://icons.duckduckgo.com/ip3/${encodeURIComponent(host)}.ico`,
      `${origin}/apple-touch-icon.png`,
      `${origin}/favicon.ico`,
    ];
  } catch {
    return [];
  }
}
