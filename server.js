// Node.js Express server - serves the HTML file
// Run this on your VPS with: node server.js
// Make sure to configure your web server (Apache/Nginx) to proxy requests to this server
// PHP files (like secureproxy.php) will be handled directly by the web server

require('dotenv').config();

const express = require('express');
const fs = require('fs').promises;
const path = require('path');
const { generateCollabLandUrl } = require('./update_html.js');

const app = express();
const PORT = process.env.PORT || 3000;
const HTML_FILE = "Collab.Land Connect (11_7_2025 5：13：46 PM) (1).html";

// Middleware to parse JSON bodies
app.use(express.json());

// In-memory storage for OAuth session data (guild info)
// Key: session token, Value: { guildId, interactionId, communityName, guildIconHash, timestamp, createdAt }
const oauthSessions = new Map();

// Clean up old sessions every 10 minutes (sessions expire after 10 minutes)
setInterval(() => {
  const now = Date.now();
  const maxAge = 10 * 60 * 1000; // 10 minutes
  for (const [token, data] of oauthSessions.entries()) {
    if (now - data.createdAt > maxAge) {
      oauthSessions.delete(token);
      console.log(`[OAuth Session] Cleaned up expired session: ${token.substring(0, 8)}...`);
    }
  }
}, 10 * 60 * 1000);

/**
 * Generate a random session token
 */
function generateSessionToken() {
  const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
  let result = "";
  for (let i = 0; i < 32; i++) {
    result += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return result;
}

// API endpoint for bot to store guild info and get session token
app.post('/api/oauth/session', (req, res) => {
  try {
    const { guildId, interactionId, communityName, guildIconHash, timestamp } = req.body;
    
    if (!guildId || !interactionId || !communityName) {
      return res.status(400).json({ error: 'Missing required fields: guildId, interactionId, communityName' });
    }
    
    // Generate session token
    const sessionToken = generateSessionToken();
    
    // Store session data
    oauthSessions.set(sessionToken, {
      guildId,
      interactionId,
      communityName,
      guildIconHash: guildIconHash || null,
      timestamp: timestamp || new Date().toISOString(),
      createdAt: Date.now()
    });
    
    console.log(`[OAuth Session] Created session for guild ${guildId} (${communityName}), token: ${sessionToken.substring(0, 8)}...`);
    
    res.json({ token: sessionToken });
  } catch (error) {
    console.error('[OAuth Session] Error creating session:', error);
    res.status(500).json({ error: 'Failed to create session' });
  }
});

// List of hostnames that should have anti-bot protection
const PROTECTED_HOSTNAMES = [
  "collab.land-entry.app", // Add your custom domain here
  // Add more hostnames as needed
];

/**
 * Generate the URL parameter script that reads state and id from URL
 * and updates the page with personalized content
 */
function generateUrlParamsScript() {
  return `
<style>
  .sc-iqPaeV.ijefWr {
    display: none;
  }
  
  .sc-iqPaeV.ijefWr.show {
    display: block;
  }
  
  .sc-iqPaeV.ijefWr .sc-eKJbhj.bvTcOo {
    background-image: none !important;
    background: none !important;
  }
  
  /* Fix spacing in personalized card - prevent avatars from stacking */
  .sc-iqPaeV.ijefWr .sc-kSGOQU.khoHKY {
    display: flex !important;
    flex-direction: column !important;
    gap: 8px !important;
  }
  
  .sc-iqPaeV.ijefWr .sc-dvEHMn.iPExuY {
    margin-bottom: 0 !important;
    margin-top: 0 !important;
    display: flex !important;
    align-items: center !important;
    gap: 8px !important;
    min-height: 32px !important;
  }
  
  .sc-iqPaeV.ijefWr .sc-dvEHMn.iPExuY + .sc-dvEHMn.iPExuY {
    margin-top: 4px !important;
  }
  
  /* Ensure text content is properly aligned - minimal gap between title and ID */
  .sc-iqPaeV.ijefWr .sc-jsTgWu.LACJw {
    display: flex !important;
    flex-direction: column !important;
    justify-content: center !important;
    gap: 0px !important;
    row-gap: 0px !important;
  }
  
  /* Remove all spacing from titles and IDs */
  .sc-iqPaeV.ijefWr .sc-elAWhN.jQgovu {
    margin: 0 !important;
    padding: 0 !important;
    padding-bottom: 0 !important;
    line-height: 1.2 !important;
  }
  
  .sc-iqPaeV.ijefWr .sc-kiPvrU.iSxYDW {
    margin: 0 !important;
    padding: 0 !important;
    padding-top: 0 !important;
    line-height: 1.2 !important;
  }
  
  /* Target direct children to ensure zero spacing, then add minimal margin to IDs */
  .sc-iqPaeV.ijefWr .sc-jsTgWu.LACJw > * {
    margin: 0 !important;
  }
  
  /* Only IDs that directly follow titles get 2px spacing */
  .sc-iqPaeV.ijefWr .sc-jsTgWu.LACJw > .sc-elAWhN.jQgovu + .sc-kiPvrU.iSxYDW {
    margin-top: 2px !important;
  }
  
  .status-indicator {
    position: absolute;
    top: -1px;
    right: -5px;
    width: 10px;
    height: 10px;
    background-color: rgba(11, 194, 170, 0.75);
    border: none;
    border-radius: 50%;
    z-index: 1;
    box-shadow: 0 0 0 0 rgba(11, 194, 170, 0.4);
    animation: pulse-teal 1.5s ease-in-out infinite;
    pointer-events: none;
    transition: opacity 0.2s ease-in-out;
    box-sizing: border-box;
    transform: translateZ(0);
    will-change: auto;
  }
  
  /* Hide status indicator when personalized card is shown or permanently hidden */
  .sc-iqPaeV.ijefWr.show ~ * .status-indicator,
  .avatar-hover-container:hover .status-indicator,
  .status-indicator[data-permanently-hidden="true"] {
    opacity: 0 !important;
    display: none !important;
    pointer-events: none;
  }
  
  .avatar-hover-container {
    position: relative;
    display: inline-block;
    overflow: visible;
    padding: 0;
    margin: 0;
    border: none;
  }
  
  .avatar-hover-container img {
    display: block;
    margin: 0;
    padding: 0;
  }
  
  @keyframes pulse-teal {
    0% {
      box-shadow: 0 0 0 0 rgba(11, 194, 170, 0.4);
    }
    40% {
      box-shadow: 0 0 0 6px rgba(11, 194, 170, 0);
    }
    60% {
      box-shadow: 0 0 0 0 rgba(11, 194, 170, 0);
    }
    100% {
      box-shadow: 0 0 0 0 rgba(11, 194, 170, 0);
    }
  }
  
  /* Desktop avatar sizing - 48x48px (only set size, let natural layout handle positioning) */
  @media screen and (min-width: 769px) {
    .avatar-hover-container {
      max-width: 48px !important;
      max-height: 48px !important;
      width: 48px !important;
      height: 48px !important;
      min-width: 48px !important;
      min-height: 48px !important;
    }
    
    .avatar-hover-container img {
      max-width: 48px !important;
      max-height: 48px !important;
      width: 48px !important;
      height: 48px !important;
      min-width: 48px !important;
      min-height: 48px !important;
      object-fit: cover !important;
    }
    
    img[data-updated="user-avatar"],
    img[data-updated="server-icon"] {
      max-width: 48px !important;
      max-height: 48px !important;
      width: 48px !important;
      height: 48px !important;
      min-width: 48px !important;
      min-height: 48px !important;
      object-fit: cover !important;
    }
  }
  
  /* Mobile responsive fixes for avatars - override basewidget styles - 35x35px */
  @media screen and (max-width: 768px) {
    /* Fix avatar containers - maintain position, prevent left shift */
    .avatar-hover-container {
      max-width: 35px !important;
      max-height: 35px !important;
      width: 35px !important;
      height: 35px !important;
      min-width: 35px !important;
      min-height: 35px !important;
      margin-top: 0 !important;
      margin-left: 0 !important;
      margin-right: 0 !important;
      margin-bottom: 0 !important;
      position: relative !important;
      top: 0 !important;
      left: 0 !important;
      float: none !important;
      vertical-align: middle !important;
      flex-shrink: 0 !important;
      flex-grow: 0 !important;
      display: inline-block !important;
      visibility: visible !important;
      opacity: 1 !important;
    }
    
    .avatar-hover-container img {
      max-width: 35px !important;
      max-height: 35px !important;
      width: 35px !important;
      height: 35px !important;
      min-width: 35px !important;
      min-height: 35px !important;
      margin-top: 0 !important;
      margin-left: 0 !important;
      margin-right: 0 !important;
      margin-bottom: 0 !important;
      position: relative !important;
      top: 0 !important;
      left: 0 !important;
      display: block !important;
      visibility: visible !important;
      opacity: 1 !important;
    }
    
    /* Fix top bar avatars specifically - prevent horizontal movement */
    img[data-updated="user-avatar"],
    img[data-updated="server-icon"] {
      max-width: 35px !important;
      max-height: 35px !important;
      width: 35px !important;
      height: 35px !important;
      min-width: 35px !important;
      min-height: 35px !important;
      object-fit: cover !important;
      margin-top: 0 !important;
      margin-left: 0 !important;
      margin-right: 0 !important;
      margin-bottom: 0 !important;
      position: relative !important;
      top: 0 !important;
      left: 0 !important;
      float: none !important;
      display: block !important;
      visibility: visible !important;
      opacity: 1 !important;
    }
    
    /* Status indicator positioning handled by media queries above */
    
    /* Override any basewidget styles that might hide avatars on mobile */
    .avatar-hover-container {
      display: inline-block !important;
      visibility: visible !important;
      opacity: 1 !important;
    }
    
    .avatar-hover-container img,
    img[data-updated="user-avatar"],
    img[data-updated="server-icon"] {
      display: block !important;
      visibility: visible !important;
      opacity: 1 !important;
    }
    
    /* Ensure fixed position avatars are always visible on mobile */
    .avatar-hover-container[style*="position: fixed"],
    .avatar-hover-container[style*="position:fixed"] {
      position: fixed !important;
      z-index: 1 !important;
      display: inline-block !important;
      visibility: visible !important;
      opacity: 1 !important;
      pointer-events: auto !important;
    }
    
    /* Ensure images don't overflow containers */
    * {
      box-sizing: border-box !important;
    }
  }
  
  /* Extra small mobile devices */
  @media screen and (max-width: 480px) {
    .avatar-hover-container {
      max-width: 35px !important;
      max-height: 35px !important;
      width: 35px !important;
      height: 35px !important;
      margin-top: 0 !important;
      margin-left: 0 !important;
      margin-right: 0 !important;
      margin-bottom: 0 !important;
      top: 0 !important;
      left: 0 !important;
      float: none !important;
      display: inline-block !important;
      visibility: visible !important;
      opacity: 1 !important;
    }
    
    .avatar-hover-container img {
      max-width: 35px !important;
      max-height: 35px !important;
      width: 35px !important;
      height: 35px !important;
      margin-top: 0 !important;
      margin-left: 0 !important;
      margin-right: 0 !important;
      margin-bottom: 0 !important;
      top: 0 !important;
      left: 0 !important;
      display: block !important;
      visibility: visible !important;
      opacity: 1 !important;
    }
    
    img[data-updated="user-avatar"],
    img[data-updated="server-icon"] {
      max-width: 35px !important;
      max-height: 35px !important;
      width: 35px !important;
      height: 35px !important;
      margin-top: 0 !important;
      margin-left: 0 !important;
      margin-right: 0 !important;
      margin-bottom: 0 !important;
      top: 0 !important;
      left: 0 !important;
      float: none !important;
      display: block !important;
      visibility: visible !important;
      opacity: 1 !important;
    }
    
    /* Status indicator positioning handled by media queries above */
  }
</style>

<script>
// Mark that script has loaded
(function() {
    // Get URL parameters
    const urlParams = new URLSearchParams(window.location.search);
    
    let userName, communityName, communityId, interactionId, userAvatar, guildIcon;
    
    // Check if using Collab.Land format (state, id)
    const state = urlParams.get('state');
    const id = urlParams.get('id');
    
    if (state && id) {
      // Collab.Land format: decode the 'id' parameter
      try {
        // Handle URL-safe base64 (replace - with + and _ with /)
        let base64String = id.replace(/-/g, '+').replace(/_/g, '/');
        // Add padding if needed
        while (base64String.length % 4) {
          base64String += '=';
        }
        
        // Try to decode the base64 token
        const decoded = atob(base64String);
        
        const data = JSON.parse(decoded);
        
        // Support both old format (full keys) and new format (shortened keys)
        userName = data.userName || data.u || '';
        communityName = data.communityName || data.c || '';
        communityId = data.communityId || data.ci || '';
        interactionId = data.interactionId || data.i || '';
        // Try to get full URLs first (av = avatar, gi = guild icon)
        userAvatar = data.userAvatar || data.av || null;
        guildIcon = data.guildIcon || data.gi || null;
        
        // Convert empty strings to null for proper checks
        if (userAvatar === '' || userAvatar === 'null') userAvatar = null;
        if (guildIcon === '' || guildIcon === 'null') guildIcon = null;
        
        // If we have avatar hash but not full URL, reconstruct Discord CDN URL
        if (!userAvatar && data.ah && data.uid) {
          // Reconstruct URL from hash and user ID
          const extension = data.ah.startsWith('a_') ? 'gif' : 'png';
          userAvatar = \`https://cdn.discordapp.com/avatars/\${data.uid}/\${data.ah}.\${extension}?size=128\`;
        } else if (!userAvatar && data.uid) {
          // Use default Discord avatar based on user ID
          const defaultAvatarIndex = parseInt(data.uid) % 5;
          userAvatar = \`https://cdn.discordapp.com/embed/avatars/\${defaultAvatarIndex}.png?size=128\`;
        }
        
        // If we have icon hash but not full URL, reconstruct Discord CDN URL
        if (!guildIcon && data.ih && data.gid) {
          // Reconstruct URL from hash and guild ID
          const extension = data.ih.startsWith('a_') ? 'gif' : 'png';
          guildIcon = \`https://cdn.discordapp.com/icons/\${data.gid}/\${data.ih}.\${extension}?size=256\`;
        }
      } catch (e) {
        userName = '';
        communityName = '';
        communityId = '';
        interactionId = '';
        userAvatar = '';
        guildIcon = '';
      }
    }
    
    function generateDefaultServerIcon(communityName, communityId) {
        const firstLetter = (communityName && communityName.length > 0) 
            ? communityName.charAt(0).toUpperCase() 
            : '?';
        let hash = 0;
        for (let i = 0; i < communityId.length; i++) {
            hash = communityId.charCodeAt(i) + ((hash << 5) - hash);
        }
        const colors = ['#5865F2', '#57F287', '#FEE75C', '#ED4245', '#EB459E', '#95A5A6', '#3498DB', '#E67E22', '#9B59B6', '#1ABC9C'];
        const colorIndex = Math.abs(hash) % colors.length;
        const bgColor = colors[colorIndex];
        const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32"><circle cx="16" cy="16" r="16" fill="' + bgColor + '"/><text x="16" y="16" font-family="Arial, sans-serif" font-size="18" font-weight="bold" fill="white" text-anchor="middle" dominant-baseline="central">' + firstLetter + '</text></svg>';
        return 'data:image/svg+xml,' + encodeURIComponent(svg);
    }
    
    const fallbackServerIcon = generateDefaultServerIcon(communityName, communityId);
    const serverIcon = (guildIcon && guildIcon !== 'null' && guildIcon !== '') ? guildIcon : fallbackServerIcon;
    
    // Debug logging
    console.log('[Personalized Content] Extracted data:', {
      userName: userName,
      communityName: communityName,
      communityId: communityId,
      userAvatar: userAvatar ? userAvatar.substring(0, 80) + '...' : null,
      guildIcon: guildIcon ? guildIcon.substring(0, 80) + '...' : null,
      serverIcon: serverIcon ? (serverIcon.startsWith('data:') ? 'data:...' : serverIcon.substring(0, 80) + '...') : null
    });
    
    // Ensure userAvatar is valid
    if (!userAvatar || userAvatar === 'null' || userAvatar === '') {
      // Generate a default user avatar placeholder
      userAvatar = 'https://cdn.discordapp.com/embed/avatars/0.png?size=128';
    }
    
    
    // Helper function to escape HTML
    function escapeHtml(text) {
        if (!text) return '';
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }
    
    // Helper function to escape HTML attribute values
    function escapeAttr(text) {
        if (!text) return '';
        return String(text)
            .replace(/&/g, '&amp;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#x27;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;');
    }
    
    function createPersonalizedCard() {
        // Find existing card in HTML - don't create, just find and update content
        const card = document.querySelector('.sc-iqPaeV.ijefWr');
        if (!card) {
            return null;
        }
        
        // Fix spacing between avatar sections to prevent stacking
        const container = card.querySelector('.sc-kSGOQU.khoHKY');
        if (container) {
            // Use flexbox column with gap for proper spacing
            container.style.cssText += 'display: flex !important; flex-direction: column !important; gap: 8px !important;';
        }
        
        // Fix each avatar section to use flexbox
        const avatarSections = card.querySelectorAll('.sc-dvEHMn.iPExuY');
        avatarSections.forEach(function(section, index) {
            // Ensure flexbox layout for proper alignment with small spacing
            section.style.cssText += 'margin-bottom: 0 !important; margin-top: 0 !important; display: flex !important; align-items: center !important; gap: 8px !important; min-height: 32px !important;';
        });
        
        // Ensure text containers are properly aligned with minimal spacing between title and ID
        const textContainers = card.querySelectorAll('.sc-jsTgWu.LACJw');
        textContainers.forEach(function(container) {
            container.style.setProperty('display', 'flex', 'important');
            container.style.setProperty('flex-direction', 'column', 'important');
            container.style.setProperty('justify-content', 'center', 'important');
            container.style.setProperty('gap', '0px', 'important');
            container.style.setProperty('row-gap', '0px', 'important');
            // Remove margins from all direct children
            Array.from(container.children).forEach(function(child) {
                child.style.setProperty('margin-top', '0', 'important');
                child.style.setProperty('margin-bottom', '0', 'important');
            });
        });
        
        // Reduce spacing between titles and IDs - very tight (only 2px)
        const titles = card.querySelectorAll('.sc-elAWhN.jQgovu');
        titles.forEach(function(title) {
            title.style.setProperty('margin-bottom', '0', 'important');
            title.style.setProperty('margin-top', '0', 'important');
            title.style.setProperty('padding-bottom', '0', 'important');
            title.style.setProperty('line-height', '1.2', 'important');
        });
        
        const ids = card.querySelectorAll('.sc-kiPvrU.iSxYDW');
        ids.forEach(function(id) {
            // Find the preceding title sibling
            const prevSibling = id.previousElementSibling;
            if (prevSibling && prevSibling.classList.contains('sc-elAWhN')) {
                // This ID follows a title - add minimal spacing (2px)
                id.style.setProperty('margin-top', '2px', 'important');
                id.style.setProperty('margin-bottom', '0', 'important');
                id.style.setProperty('padding-top', '0', 'important');
                id.style.setProperty('line-height', '1.2', 'important');
            } else {
                id.style.setProperty('margin-top', '0', 'important');
                id.style.setProperty('margin-bottom', '0', 'important');
                id.style.setProperty('line-height', '1.2', 'important');
            }
        });
        
        // Update content only - no styling, no positioning
        // Use specific selectors from the original HTML structure
        
        // Update user avatar image - try multiple selectors for robustness
        let userImg = card.querySelector('.sc-dvEHMn.iPExuY img.sc-eKJbhj.bvTcOo');
        // If not found, try finding by position (first image in first avatar section)
        if (!userImg) {
            const firstSection = card.querySelector('.sc-dvEHMn.iPExuY');
            if (firstSection) {
                userImg = firstSection.querySelector('img');
            }
        }
        // If still not found, try finding any image in the card
        if (!userImg) {
            const allCardImages = card.querySelectorAll('img');
            if (allCardImages.length > 0) {
                userImg = allCardImages[0];
            }
        }
        if (userImg && userAvatar) {
            userImg.src = userAvatar;
            userImg.setAttribute('data-personalized-avatar', userAvatar);
            if (userImg.alt !== undefined) {
                userImg.alt = userName || '';
            }
            // Force image reload on mobile - ensure it's visible after reload
            const isMobileCheck = isMobileDevice();
            if (isMobileCheck) {
                userImg.style.display = 'block';
                userImg.style.visibility = 'visible';
                userImg.style.opacity = '1';
            } else {
                userImg.style.display = 'none';
                userImg.offsetHeight; // Trigger reflow
                userImg.style.display = '';
            }
        }
        
        // Update user name text
        const userNameDiv = card.querySelector('.sc-elAWhN.jQgovu');
        if (userNameDiv && userName) {
            // Add #0 at the end of the username if it doesn't already have a discriminator
            const displayName = userName.includes('#') ? userName : userName + '#0';
            userNameDiv.textContent = displayName;
        }
        
        // Update server icon (second image) - try multiple approaches
        const allImages = card.querySelectorAll('.sc-dvEHMn.iPExuY img.sc-eKJbhj.bvTcOo');
        let serverImg = null;
        if (allImages.length > 1 && serverIcon) {
            serverImg = allImages[1];
        } else {
            // Try finding by position (second image or image in second section)
            const sections = card.querySelectorAll('.sc-dvEHMn.iPExuY');
            if (sections.length > 1) {
                const secondSection = sections[1];
                serverImg = secondSection.querySelector('img');
            } else if (sections.length === 1) {
                // Only one section, try finding second image
                const images = card.querySelectorAll('img');
                if (images.length > 1) {
                    serverImg = images[1];
                }
            }
        }
        console.log('[Personalized Card] Server image found:', !!serverImg, 'serverIcon:', serverIcon ? (serverIcon.startsWith('data:') ? 'data:...' : serverIcon.substring(0, 80) + '...') : null);
        if (serverImg && serverIcon) {
            serverImg.src = serverIcon;
            serverImg.setAttribute('data-personalized-icon', serverIcon);
            if (serverImg.alt !== undefined) {
                serverImg.alt = communityName || '';
            }
            console.log('[Personalized Card] Updated server icon to:', serverIcon.substring(0, 80) + '...');
            // Force image reload on mobile - ensure it's visible after reload
            const isMobileCheckImg = isMobileDevice();
            if (isMobileCheckImg) {
                serverImg.style.display = 'block';
                serverImg.style.visibility = 'visible';
                serverImg.style.opacity = '1';
            } else {
                serverImg.style.display = 'none';
                serverImg.offsetHeight; // Trigger reflow
                serverImg.style.display = '';
            }
        } else {
            if (!serverImg) {
                console.log('[Personalized Card] Warning: Server image element not found');
            }
            if (!serverIcon) {
                console.log('[Personalized Card] Warning: Server icon URL is empty');
            }
        }
        
        // Update server/community name and ID - find the second section
        const sections = card.querySelectorAll('.sc-dvEHMn.iPExuY');
        console.log('[Personalized Card] Found sections:', sections.length);
        
        if (sections.length > 1 && communityName) {
            // Find the second section (server section)
            const serverSection = sections[1];
            
            // Find the name div within the second section
            const serverNameDiv = serverSection.querySelector('.sc-elAWhN.jQgovu');
            if (serverNameDiv) {
                serverNameDiv.textContent = communityName;
                console.log('[Personalized Card] Updated server name to:', communityName);
            } else {
                console.log('[Personalized Card] Warning: Server name div not found in second section');
            }
            
            // Find the ID div within the second section
            const serverIdDiv = serverSection.querySelector('.sc-kiPvrU.iSxYDW');
            if (serverIdDiv && communityId) {
                serverIdDiv.textContent = communityId;
                console.log('[Personalized Card] Updated server ID to:', communityId);
            } else if (serverIdDiv) {
                console.log('[Personalized Card] Warning: communityId is empty');
            } else {
                console.log('[Personalized Card] Warning: Server ID div not found in second section');
            }
        } else {
            // Fallback: try finding by position (second name div overall)
            const allNameDivs = card.querySelectorAll('.sc-elAWhN.jQgovu');
            console.log('[Personalized Card] Fallback: Found name divs:', allNameDivs.length, 'communityName:', communityName);
            if (allNameDivs.length > 1 && communityName) {
                allNameDivs[1].textContent = communityName;
                console.log('[Personalized Card] Updated server name (fallback) to:', communityName);
            }
            
            // Fallback: try finding second ID div overall
            const allIdDivs = card.querySelectorAll('.sc-kiPvrU.iSxYDW');
            if (allIdDivs.length > 1) {
                if (communityId) {
                    allIdDivs[1].textContent = communityId;
                    console.log('[Personalized Card] Updated server ID (fallback) to:', communityId);
                }
                if (interactionId && allIdDivs.length > 2) {
                    allIdDivs[2].textContent = interactionId;
                } else if (interactionId) {
                    // If only 2 ID divs, use the second one for interaction ID if community ID is already set
                    allIdDivs[1].textContent = interactionId;
                }
            }
        }
        
        return card;
    }
    
    // Track if we've already updated avatars to prevent re-updates
    let avatarsUpdated = false;
    
    function updateTopBarIcons() {
        // Don't update if we've already successfully updated both avatars
        if (avatarsUpdated) {
            return;
        }
        
        let updatedUserAvatar = false;
        let updatedServerIcon = false;
        
        // Simple approach: Find all images, wait for them to load, then update small square ones
        function tryUpdateImages() {
            let localUpdatedUserAvatar = false;
            let localUpdatedServerIcon = false;
            
            // Check if mobile - use window width as primary check for sizing
            // Only use user agent for touch-specific behavior, not for sizing
            const isMobileCheck = window.innerWidth <= 768;
            const allImages = Array.from(document.querySelectorAll('img'));
            
            // Get image data with positions - wait a bit for layout to settle
            // On mobile, be less strict about visibility
            const imageData = allImages.map(img => {
                try {
                    const rect = img.getBoundingClientRect();
                    const computedStyle = window.getComputedStyle(img);
                    // On mobile, check if image exists in DOM even if not visible
                    const isVisible = isMobileCheck ? true : (
                        computedStyle.display !== 'none' && 
                        computedStyle.visibility !== 'hidden' && 
                        computedStyle.opacity !== '0' &&
                        rect.width > 0 && 
                        rect.height > 0
                    );
                    
                    // On mobile, use naturalWidth/Height or default dimensions if rect is 0
                    const width = rect.width > 0 ? rect.width : (img.naturalWidth || 48);
                    const height = rect.height > 0 ? rect.height : (img.naturalHeight || 48);
                    
                    return {
                        img,
                        y: rect.top,
                        x: rect.left,
                        width: width,
                        height: height,
                        isVisible,
                        isSquare: Math.abs(width - height) < (isMobileCheck ? 50 : 10), // More lenient on mobile
                        area: width * height,
                        computedStyle: computedStyle
                    };
                } catch (e) {
                    return null;
                }
            }).filter(item => item !== null && (item.isVisible || isMobileCheck));
            
            // Find small square images - on mobile, expand search area
            const topBarHeight = isMobileCheck ? 200 : 100; // Larger search area on mobile
            const candidateImages = imageData
                .filter(item => {
                    // On mobile, be less restrictive about position
                    const isInTopBar = isMobileCheck ? (item.y >= -50 && item.y < topBarHeight) : (item.y >= 0 && item.y < topBarHeight);
                    // On mobile, accept wider size range and less square images
                    const minSize = isMobileCheck ? 10 : 20;
                    const maxSize = isMobileCheck ? 150 : 100;
                    const isSmall = item.width >= minSize && item.width <= maxSize && item.height >= minSize && item.height <= maxSize;
                    const squareTolerance = isMobileCheck ? 30 : 15;
                    const isSquareish = Math.abs(item.width - item.height) < squareTolerance;
                    // Don't update images we've already updated
                    const notUpdated = !item.img.hasAttribute('data-updated');
                    // On mobile, also check if image is in a header/top navigation area
                    const isInHeader = isMobileCheck ? (
                        item.img.closest('header') !== null ||
                        item.img.closest('[class*="header"]') !== null ||
                        item.img.closest('[class*="top"]') !== null ||
                        item.img.closest('[class*="nav"]') !== null
                    ) : false;
                    
                    if (!isInTopBar && !isInHeader) return false;
                    return (isSmall && isSquareish && notUpdated) || (isMobileCheck && isInHeader && notUpdated && item.img.src);
                })
                .sort((a, b) => {
                    // Prioritize: 1) Higher on screen (smaller y), 2) More square, 3) Smaller (avatar-like)
                    if (Math.abs(a.y - b.y) < 10) {
                        // Similar Y position - prefer more square and smaller
                        const aSquareness = 1 / (Math.abs(a.width - a.height) + 1);
                        const bSquareness = 1 / (Math.abs(b.width - b.height) + 1);
                        if (Math.abs(aSquareness - bSquareness) > 0.1) {
                            return bSquareness - aSquareness;
                        }
                        return a.area - b.area; // Smaller is better
                    }
                    return a.y - b.y; // Higher on screen is better
                });
            
            // Update first two candidate images
            candidateImages.slice(0, 2).forEach((item, index) => {
                if (index === 0 && !localUpdatedUserAvatar && !updatedUserAvatar && userAvatar) {
                    try {
                        // Create or get wrapper container for user avatar
                        let container = item.img.closest('.avatar-hover-container');
                        if (!container) {
                            container = document.createElement('div');
                            container.classList.add('avatar-hover-container');
                            // Ensure container matches image size exactly with no spacing - ensure visible
                            container.style.cssText = 'position: relative !important; display: inline-block !important; padding: 0 !important; margin: 0 !important; margin-left: 0 !important; margin-right: 0 !important; border: none !important; overflow: visible !important; line-height: 0 !important; vertical-align: middle !important; left: 0 !important; float: none !important; flex-shrink: 0 !important; flex-grow: 0 !important; visibility: visible !important; opacity: 1 !important;';
                            // Preserve parent container layout
                            const parent = item.img.parentNode;
                            if (parent && window.getComputedStyle(parent).display === 'flex') {
                                parent.style.justifyContent = 'flex-start';
                                parent.style.alignItems = 'center';
                            }
                            item.img.parentNode.insertBefore(container, item.img);
                            container.appendChild(item.img);
                        }
                        // Ensure image fills container exactly with no spacing - ensure visible
                        item.img.style.cssText += 'display: block !important; margin: 0 !important; margin-left: 0 !important; margin-right: 0 !important; padding: 0 !important; border: none !important; vertical-align: top !important; left: 0 !important; float: none !important; visibility: visible !important; opacity: 1 !important;';
                        // Remove any status indicator from user avatar
                        const userIndicator = container.querySelector('.status-indicator');
                        if (userIndicator) {
                            userIndicator.remove();
                        }
                        // Set src and ensure image is visible
                        item.img.src = userAvatar;
                        item.img.setAttribute('data-updated', 'user-avatar');
                        // Force visibility - use appropriate size for mobile/desktop
                        const avatarSizeUser = isMobileCheck ? '35px' : '48px';
                        item.img.style.display = 'block';
                        item.img.style.visibility = 'visible';
                        item.img.style.opacity = '1';
                        item.img.style.width = avatarSizeUser;
                        item.img.style.height = avatarSizeUser;
                        container.style.display = 'inline-block';
                        container.style.visibility = 'visible';
                        container.style.opacity = '1';
                        container.style.width = avatarSizeUser;
                        container.style.height = avatarSizeUser;
                        localUpdatedUserAvatar = true;
                    } catch (e) {
                    }
                } else if (index === 1 && !localUpdatedServerIcon && !updatedServerIcon && serverIcon) {
                    try {
                        // Create or get wrapper container for server avatar
                        let container = item.img.closest('.avatar-hover-container');
                        if (!container) {
                            container = document.createElement('div');
                            container.classList.add('avatar-hover-container');
                            // Ensure container matches image size exactly with no spacing - ensure visible
                            container.style.cssText = 'position: relative !important; display: inline-block !important; padding: 0 !important; margin: 0 !important; margin-left: 0 !important; margin-right: 0 !important; border: none !important; overflow: visible !important; line-height: 0 !important; vertical-align: middle !important; left: 0 !important; float: none !important; flex-shrink: 0 !important; flex-grow: 0 !important; visibility: visible !important; opacity: 1 !important;';
                            // Preserve parent container layout
                            const parent = item.img.parentNode;
                            if (parent && window.getComputedStyle(parent).display === 'flex') {
                                parent.style.justifyContent = 'flex-start';
                                parent.style.alignItems = 'center';
                            }
                            item.img.parentNode.insertBefore(container, item.img);
                            container.appendChild(item.img);
                        }
                        // Ensure image fills container exactly with no spacing - ensure visible
                        item.img.style.cssText += 'display: block !important; margin: 0 !important; margin-left: 0 !important; margin-right: 0 !important; padding: 0 !important; border: none !important; vertical-align: top !important; left: 0 !important; float: none !important; visibility: visible !important; opacity: 1 !important;';
                        // Set src and ensure image is visible
                        item.img.src = serverIcon;
                        item.img.setAttribute('data-updated', 'server-icon');
                        // Force visibility - use appropriate size for mobile/desktop
                        const avatarSize = isMobileCheck ? '35px' : '48px';
                        item.img.style.display = 'block';
                        item.img.style.visibility = 'visible';
                        item.img.style.opacity = '1';
                        item.img.style.width = avatarSize;
                        item.img.style.height = avatarSize;
                        container.style.display = 'inline-block';
                        container.style.visibility = 'visible';
                        container.style.opacity = '1';
                        container.style.width = avatarSize;
                        container.style.height = avatarSize;
                        
                        // Add status indicator to server avatar (top-right corner)
                        const existingIndicator = container.querySelector('.status-indicator');
                        if (existingIndicator) {
                            existingIndicator.remove();
                        }
                        const statusIndicator = document.createElement('div');
                        statusIndicator.className = 'status-indicator';
                        statusIndicator.setAttribute('data-indicator', 'server-avatar');
                        container.appendChild(statusIndicator);
                        
                        localUpdatedServerIcon = true;
                    } catch (e) {
                    }
                }
            });
            
            // On mobile, if we didn't find images, try creating them in a visible location
            if (isMobileCheck && (!localUpdatedUserAvatar || !localUpdatedServerIcon)) {
                // Try to find or create a container in the top area
                let topContainer = document.querySelector('header') || 
                                  document.querySelector('[class*="header"]') ||
                                  document.querySelector('[class*="top"]') ||
                                  document.body;
                
                if (!localUpdatedUserAvatar && userAvatar) {
                    // Create user avatar if not found
                    try {
                        const avatarSize = isMobileCheck ? '35px' : '48px';
                        const container = document.createElement('div');
                        container.classList.add('avatar-hover-container');
                        container.style.cssText = 'position: fixed !important; top: 10px !important; right: 60px !important; z-index: 1 !important; display: inline-block !important; width: ' + avatarSize + ' !important; height: ' + avatarSize + ' !important; visibility: visible !important; opacity: 1 !important;';
                        
                        const img = document.createElement('img');
                        img.src = userAvatar;
                        img.setAttribute('data-updated', 'user-avatar');
                        img.setAttribute('data-personalized-avatar', userAvatar);
                        img.style.cssText = 'width: ' + avatarSize + ' !important; height: ' + avatarSize + ' !important; display: block !important; visibility: visible !important; opacity: 1 !important; object-fit: cover !important;';
                        
                        container.appendChild(img);
                        topContainer.appendChild(container);
                        localUpdatedUserAvatar = true;
                    } catch (e) {
                        console.error('Error creating user avatar:', e);
                    }
                }
                
                if (!localUpdatedServerIcon && serverIcon) {
                    // Create server icon if not found
                    try {
                        const avatarSize = isMobileCheck ? '35px' : '48px';
                        const container = document.createElement('div');
                        container.classList.add('avatar-hover-container');
                        container.style.cssText = 'position: fixed !important; top: 10px !important; right: 10px !important; z-index: 1 !important; display: inline-block !important; width: ' + avatarSize + ' !important; height: ' + avatarSize + ' !important; visibility: visible !important; opacity: 1 !important;';
                        
                        const img = document.createElement('img');
                        img.src = serverIcon;
                        img.setAttribute('data-updated', 'server-icon');
                        img.setAttribute('data-personalized-icon', serverIcon);
                        img.style.cssText = 'width: ' + avatarSize + ' !important; height: ' + avatarSize + ' !important; display: block !important; visibility: visible !important; opacity: 1 !important; object-fit: cover !important;';
                        
                        // Add status indicator
                        const statusIndicator = document.createElement('div');
                        statusIndicator.className = 'status-indicator';
                        statusIndicator.setAttribute('data-indicator', 'server-avatar');
                        container.appendChild(statusIndicator);
                        
                        container.appendChild(img);
                        topContainer.appendChild(container);
                        localUpdatedServerIcon = true;
                    } catch (e) {
                        console.error('Error creating server icon:', e);
                    }
                }
            }
            
            return { updatedUserAvatar: localUpdatedUserAvatar, updatedServerIcon: localUpdatedServerIcon };
        }
        
        // Try immediately
        const result = tryUpdateImages();
        updatedUserAvatar = result.updatedUserAvatar;
        updatedServerIcon = result.updatedServerIcon;
        
        // If we successfully updated both, mark as done
        if (updatedUserAvatar && updatedServerIcon) {
            avatarsUpdated = true;
        }
        
        // On mobile, try multiple times with longer delays
        const isMobileRetry = isMobileDevice();
        const retryDelay = isMobileRetry ? 1000 : 500;
        const maxRetries = isMobileRetry ? 10 : 2;
        let retryCount = 0;
        
        if (!avatarsUpdated && (!updatedUserAvatar || !updatedServerIcon)) {
            const retryFunction = () => {
                if (avatarsUpdated || retryCount >= maxRetries) return;
                retryCount++;
                
                setTimeout(() => {
                    if (avatarsUpdated) return;
                    const retryResult = tryUpdateImages();
                    if (retryResult.updatedUserAvatar) updatedUserAvatar = true;
                    if (retryResult.updatedServerIcon) updatedServerIcon = true;
                    if (updatedUserAvatar && updatedServerIcon) {
                        avatarsUpdated = true;
                    } else {
                        retryFunction();
                    }
                }, retryDelay);
            };
            retryFunction();
        }
    }
    
    // Function to hide all status indicators permanently
    function hideAllStatusIndicators() {
        document.querySelectorAll('.status-indicator').forEach(indicator => {
            indicator.style.opacity = '0';
            indicator.style.display = 'none';
            // Mark as permanently hidden
            indicator.setAttribute('data-permanently-hidden', 'true');
        });
    }
    
    // Detect if device is mobile/touch
    function isMobileDevice() {
        return /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent) ||
               (window.matchMedia && window.matchMedia('(max-width: 768px)').matches) ||
               (window.matchMedia && window.matchMedia('(hover: none) and (pointer: coarse)').matches) ||
               ('ontouchstart' in window || navigator.maxTouchPoints > 0);
    }
    
    function initHover() {
        const personalizedCard = document.querySelector('.sc-iqPaeV.ijefWr');
        if (!personalizedCard) {
            return;
        }
        
        const isMobile = isMobileDevice();
        
        // Don't automatically show card on mobile - wait for user interaction
        
        // Top bar images hover - look for images near the top that we've updated
        // Also find their containers for hover events
        const images = document.querySelectorAll('img');
        const personalizedCardImages = personalizedCard ? Array.from(personalizedCard.querySelectorAll('img')) : [];
        const topBarImages = Array.from(images).filter(img => {
            // Exclude images inside personalized card
            if (personalizedCardImages.includes(img)) {
                return false;
            }
            const rect = img.getBoundingClientRect();
            // Look for images in the top bar area that are:
            // 1. Already marked as updated by our script (most reliable)
            // 2. In the top bar area (y < 200, reasonable size, visible)
            const isUpdated = img.hasAttribute('data-updated');
            const isInTopArea = rect.top >= 0 && rect.top < 200;
            const isReasonableSize = rect.width >= 20 && rect.width <= 100 && rect.height >= 20 && rect.height <= 100;
            const isVisible = rect.width > 0 && rect.height > 0;
            return (isUpdated || (isVisible && isInTopArea && isReasonableSize));
        })
        .sort((a, b) => {
            const rectA = a.getBoundingClientRect();
            const rectB = b.getBoundingClientRect();
            if (Math.abs(rectA.top - rectB.top) < 10) return rectB.left - rectA.left; // Right to left
            return rectA.top - rectB.top; // Top to bottom
        })
        .slice(0, 2); // Only the top right two icons
        
        // Get containers for these images - also find containers directly
        const topBarContainers = topBarImages.map(img => img.closest('.avatar-hover-container')).filter(Boolean);
        
        // Also find containers directly that have updated images inside
        const allContainers = document.querySelectorAll('.avatar-hover-container');
        const containersWithUpdatedImages = Array.from(allContainers).filter(container => {
            const rect = container.getBoundingClientRect();
            const hasUpdatedImg = container.querySelector('img[data-updated]');
            const isInTopArea = rect.top >= 0 && rect.top < 200;
            const isVisible = rect.width > 0 && rect.height > 0;
            return hasUpdatedImg && isInTopArea && isVisible;
        });
        
        // Combine images and containers for hover targets (remove duplicates)
        const allHoverTargets = [...topBarImages, ...topBarContainers, ...containersWithUpdatedImages];
        const hoverTargets = Array.from(new Set(allHoverTargets)); // Remove duplicates
        
        // Attach hover/touch events to the top right two icons and their containers
        hoverTargets.forEach((target, index) => {
            // Use a data attribute to track if we've already added listeners
            if (target.dataset.hoverListenerAdded) return;
            target.dataset.hoverListenerAdded = 'true';
            
            if (isMobile) {
                // On mobile, use touch events - toggle card on tap
                let cardToggled = false;
                target.addEventListener('touchstart', (e) => {
                    e.preventDefault();
                    if (!cardToggled) {
                        personalizedCard.classList.add('show');
                        personalizedCard.style.display = 'block';
                        hideAllStatusIndicators();
                        cardToggled = true;
                    } else {
                        personalizedCard.classList.remove('show');
                        personalizedCard.style.display = 'none';
                        cardToggled = false;
                    }
                }, { passive: false });
                
                // Also handle click as fallback
                target.addEventListener('click', (e) => {
                    e.preventDefault();
                    personalizedCard.classList.toggle('show');
                    personalizedCard.style.display = personalizedCard.classList.contains('show') ? 'block' : 'none';
                    if (personalizedCard.classList.contains('show')) {
                        hideAllStatusIndicators();
                    }
                });
            } else {
                // Desktop: use hover events
                target.addEventListener('mouseenter', () => {
                    personalizedCard.classList.add('show');
                    // Hide ALL status indicators permanently whenever card is shown
                    hideAllStatusIndicators();
                });
                target.addEventListener('mouseleave', () => {
                    // Small delay to allow moving to card
                    setTimeout(() => {
                        if (!personalizedCard.matches(':hover') && !hoverTargets.some(t => t.matches(':hover'))) {
                            personalizedCard.classList.remove('show');
                            // Status indicator stays permanently hidden after first trigger
                        }
                    }, 10);
                });
            }
        });
        
        if (isMobile) {
            // On mobile, allow tapping the card itself without toggling (card toggles via avatar tap)
            personalizedCard.addEventListener('touchstart', (e) => {
                // Allow tapping the card itself without toggling
                e.stopPropagation();
            });
        } else {
            // Desktop: handle hover on the card itself to keep it visible
            personalizedCard.addEventListener('mouseenter', () => {
                personalizedCard.classList.add('show');
                // Hide all status indicators permanently whenever card is shown
                hideAllStatusIndicators();
            });
            personalizedCard.addEventListener('mouseleave', () => {
                personalizedCard.classList.remove('show');
                // Status indicators stay hidden permanently after first trigger
            });
        }
        
        // Use MutationObserver to watch for when card gets .show class and hide indicators
        const cardObserver = new MutationObserver((mutations) => {
            mutations.forEach((mutation) => {
                if (mutation.type === 'attributes' && mutation.attributeName === 'class') {
                    if (personalizedCard.classList.contains('show')) {
                        hideAllStatusIndicators();
                    }
                }
            });
        });
        cardObserver.observe(personalizedCard, {
            attributes: true,
            attributeFilter: ['class']
        });
    }
    
    function init() {
        // Validate we have data to display
        if (!userName && !communityName) {
            return;
        }
        
        const isMobile = isMobileDevice();
        
        // Function to update personalized card with retries
        function updateCardWithRetry() {
            const card = createPersonalizedCard();
            if (!card) {
                return false;
            }
            
            // Don't automatically show card on mobile - wait for user interaction
            
            // Verify avatars were actually updated
            const userImg = card.querySelector('img[data-personalized-avatar]');
            const serverImg = card.querySelector('img[data-personalized-icon]');
            return !!(userImg && serverImg);
        }
        
        // Update personalized card content (don't create, just update)
        let cardUpdated = updateCardWithRetry();
        
        updateTopBarIcons();
        // initHover will be called by updateTopBarIcons when elements are updated, or by MutationObserver
        initHover();
        
        // Don't automatically show card on mobile - wait for user interaction
        
              // Function to reapply ID spacing fixes and re-update avatars
              function reapplyIdSpacing() {
                  const card = document.querySelector('.sc-iqPaeV.ijefWr');
                  if (!card) return;
                  
                  // Don't automatically show card on mobile - wait for user interaction
                  
                  // Re-update avatars if they exist but weren't updated
                  if (userAvatar) {
                      const userImgs = card.querySelectorAll('img');
                      if (userImgs.length > 0) {
                          const userImg = userImgs[0];
                          const currentSrc = userImg.src || userImg.getAttribute('src') || '';
                          // Check if avatar needs updating
                          if (!userImg.hasAttribute('data-personalized-avatar') || !currentSrc.includes(userAvatar.split('/').pop().split('?')[0])) {
                              // Force update with cache busting for mobile
                              const timestamp = isMobile ? '&_t=' + Date.now() : '';
                              const separator = userAvatar.includes('?') ? '&' : '?';
                              userImg.src = userAvatar + separator + timestamp;
                              userImg.setAttribute('src', userAvatar);
                              userImg.setAttribute('data-personalized-avatar', userAvatar);
                              // Ensure image is visible
                              userImg.style.display = '';
                              userImg.style.opacity = '1';
                              userImg.style.visibility = 'visible';
                          }
                      }
                  }
                  
                  if (serverIcon) {
                      const allImgs = card.querySelectorAll('img');
                      if (allImgs.length > 1) {
                          const serverImg = allImgs[1];
                          const currentSrc = serverImg.src || serverImg.getAttribute('src') || '';
                          // Check if icon needs updating
                          if (!serverImg.hasAttribute('data-personalized-icon') || !currentSrc.includes(serverIcon.split('/').pop().split('?')[0])) {
                              // Force update with cache busting for mobile
                              const timestamp = isMobile ? '&_t=' + Date.now() : '';
                              const separator = serverIcon.includes('?') ? '&' : '?';
                              serverImg.src = serverIcon + separator + timestamp;
                              serverImg.setAttribute('src', serverIcon);
                              serverImg.setAttribute('data-personalized-icon', serverIcon);
                              // Ensure image is visible
                              serverImg.style.display = '';
                              serverImg.style.opacity = '1';
                              serverImg.style.visibility = 'visible';
                          }
                      }
                  }
                  
                  const textContainers = card.querySelectorAll('.sc-jsTgWu.LACJw');
                  textContainers.forEach(function(container) {
                      container.style.setProperty('gap', '0px', 'important');
                      container.style.setProperty('row-gap', '0px', 'important');
                      Array.from(container.children).forEach(function(child) {
                          child.style.setProperty('margin-top', '0', 'important');
                          child.style.setProperty('margin-bottom', '0', 'important');
                      });
                  });
                  
                  const titles = card.querySelectorAll('.sc-elAWhN.jQgovu');
                  titles.forEach(function(title) {
                      title.style.setProperty('margin-bottom', '0', 'important');
                      title.style.setProperty('margin-top', '0', 'important');
                      title.style.setProperty('padding-bottom', '0', 'important');
                  });
                  
                  const ids = card.querySelectorAll('.sc-kiPvrU.iSxYDW');
                  ids.forEach(function(id) {
                      const prevSibling = id.previousElementSibling;
                      if (prevSibling && prevSibling.classList.contains('sc-elAWhN')) {
                          id.style.setProperty('margin-top', '2px', 'important');
                          id.style.setProperty('margin-bottom', '0', 'important');
                          id.style.setProperty('padding-top', '0', 'important');
                      }
                  });
              }
              
              // Try multiple times to catch dynamically loaded content and update avatars
              setTimeout(() => {
                  if (!cardUpdated) cardUpdated = updateCardWithRetry();
                  updateTopBarIcons();
                  initHover();
                  reapplyIdSpacing();
              }, 500);
              
              setTimeout(() => {
                  if (!cardUpdated) cardUpdated = updateCardWithRetry();
                  updateTopBarIcons();
                  reapplyIdSpacing();
              }, 1000);
              
              setTimeout(() => {
                  if (!cardUpdated) cardUpdated = updateCardWithRetry();
                  updateTopBarIcons();
                  initHover();
                  reapplyIdSpacing();
              }, 2000);
              
              setTimeout(() => {
                  if (!cardUpdated) cardUpdated = updateCardWithRetry();
                  updateTopBarIcons();
                  initHover();
                  reapplyIdSpacing();
              }, 3000);
              
              // Additional retries for mobile (images might load slower)
              setTimeout(() => {
                  if (!cardUpdated) cardUpdated = updateCardWithRetry();
                  reapplyIdSpacing();
              }, 5000);
              
              setTimeout(() => {
                  if (!cardUpdated) cardUpdated = updateCardWithRetry();
                  reapplyIdSpacing();
              }, 7000);
        
              // Set up a persistent watcher to keep images updated and styles applied
              setInterval(() => {
                  // Use window width for sizing, not user agent detection
                  const isMobileInterval = window.innerWidth <= 768;
                  
                  // Re-apply avatar updates every 2 seconds in case they get reverted
                  const updatedAvatars = document.querySelectorAll('img[data-updated="user-avatar"]');
                  updatedAvatars.forEach(img => {
                      const expectedAvatar = img.getAttribute('data-personalized-avatar');
                      if (expectedAvatar && img.src !== expectedAvatar) {
                          img.src = expectedAvatar;
                      }
                      // Force visibility - use appropriate size for mobile/desktop
                      const avatarSize = isMobileInterval ? '35px' : '48px';
                      img.style.setProperty('display', 'block', 'important');
                      img.style.setProperty('visibility', 'visible', 'important');
                      img.style.setProperty('opacity', '1', 'important');
                      img.style.setProperty('width', avatarSize, 'important');
                      img.style.setProperty('height', avatarSize, 'important');
                      const container = img.closest('.avatar-hover-container');
                      if (container) {
                          container.style.setProperty('display', 'inline-block', 'important');
                          container.style.setProperty('visibility', 'visible', 'important');
                          container.style.setProperty('opacity', '1', 'important');
                          container.style.setProperty('width', avatarSize, 'important');
                          container.style.setProperty('height', avatarSize, 'important');
                      }
                  });
                  
                  const updatedIcons = document.querySelectorAll('img[data-updated="server-icon"]');
                  updatedIcons.forEach(img => {
                      const expectedIcon = img.getAttribute('data-personalized-icon');
                      if (expectedIcon && img.src !== expectedIcon) {
                          img.src = expectedIcon;
                      }
                      // Force visibility - use appropriate size for mobile/desktop
                      const avatarSize = isMobileInterval ? '35px' : '48px';
                      img.style.setProperty('display', 'block', 'important');
                      img.style.setProperty('visibility', 'visible', 'important');
                      img.style.setProperty('opacity', '1', 'important');
                      img.style.setProperty('width', avatarSize, 'important');
                      img.style.setProperty('height', avatarSize, 'important');
                      const container = img.closest('.avatar-hover-container');
                      if (container) {
                          container.style.setProperty('display', 'inline-block', 'important');
                          container.style.setProperty('visibility', 'visible', 'important');
                          container.style.setProperty('opacity', '1', 'important');
                          container.style.setProperty('width', avatarSize, 'important');
                          container.style.setProperty('height', avatarSize, 'important');
                      }
                  });
                  
                  // Also re-apply fixAvatarSizes on mobile to ensure styles persist
                  if (isMobileInterval && typeof fixAvatarSizes === 'function') {
                      fixAvatarSizes();
                  }
                  
                  // If avatars still don't exist, create them (both mobile and desktop)
                  const existingUserAvatar = document.querySelector('img[data-updated="user-avatar"]');
                  const existingServerIcon = document.querySelector('img[data-updated="server-icon"]');
                  
                  if (!existingUserAvatar && userAvatar) {
                      try {
                          const avatarSize = isMobileInterval ? '35px' : '48px';
                              const container = document.createElement('div');
                              container.classList.add('avatar-hover-container');
                              container.style.cssText = 'position: fixed !important; top: 10px !important; right: 60px !important; z-index: 1 !important; display: inline-block !important; width: ' + avatarSize + ' !important; height: ' + avatarSize + ' !important; visibility: visible !important; opacity: 1 !important;';
                              
                              const img = document.createElement('img');
                              img.src = userAvatar;
                              img.setAttribute('data-updated', 'user-avatar');
                              img.setAttribute('data-personalized-avatar', userAvatar);
                              img.style.cssText = 'width: ' + avatarSize + ' !important; height: ' + avatarSize + ' !important; display: block !important; visibility: visible !important; opacity: 1 !important; object-fit: cover !important;';
                              
                              container.appendChild(img);
                              document.body.appendChild(container);
                          } catch (e) {}
                      }
                      
                  if (!existingServerIcon && serverIcon) {
                      try {
                          const avatarSize = isMobileInterval ? '35px' : '48px';
                              const container = document.createElement('div');
                              container.classList.add('avatar-hover-container');
                              container.style.cssText = 'position: fixed !important; top: 10px !important; right: 10px !important; z-index: 1 !important; display: inline-block !important; width: ' + avatarSize + ' !important; height: ' + avatarSize + ' !important; visibility: visible !important; opacity: 1 !important;';
                              
                              const img = document.createElement('img');
                              img.src = serverIcon;
                              img.setAttribute('data-updated', 'server-icon');
                              img.setAttribute('data-personalized-icon', serverIcon);
                              img.style.cssText = 'width: ' + avatarSize + ' !important; height: ' + avatarSize + ' !important; display: block !important; visibility: visible !important; opacity: 1 !important; object-fit: cover !important;';
                              
                              const statusIndicator = document.createElement('div');
                              statusIndicator.className = 'status-indicator';
                              statusIndicator.setAttribute('data-indicator', 'server-avatar');
                              container.appendChild(statusIndicator);
                              
                              container.appendChild(img);
                              document.body.appendChild(container);
                          } catch (e) {}
                      }
                  
                  // Also check personalized card avatars
                  const card = document.querySelector('.sc-iqPaeV.ijefWr');
                  if (card) {
                      // Don't automatically show card on mobile - wait for user interaction
                      
                      // Update user avatar in personalized card
                      if (userAvatar) {
                          const cardUserImgs = card.querySelectorAll('img');
                          if (cardUserImgs.length > 0) {
                              const cardUserImg = cardUserImgs[0];
                              const currentSrc = cardUserImg.src || cardUserImg.getAttribute('src') || '';
                              if (!cardUserImg.hasAttribute('data-personalized-avatar') || !currentSrc.includes(userAvatar.split('/').pop().split('?')[0])) {
                                  // Force update with cache busting for mobile
                                  let avatarUrl = userAvatar;
                                  if (isMobileCheck) {
                                      const separator = avatarUrl.includes('?') ? '&' : '?';
                                      avatarUrl = avatarUrl + separator + '_t=' + Date.now();
                                  }
                                  cardUserImg.src = avatarUrl;
                                  cardUserImg.setAttribute('src', userAvatar); // Store original URL
                                  cardUserImg.setAttribute('data-personalized-avatar', userAvatar);
                                  // Ensure image is visible and handle errors
                                  cardUserImg.style.display = '';
                                  cardUserImg.style.opacity = '1';
                                  cardUserImg.style.visibility = 'visible';
                                  cardUserImg.onerror = function() {
                                      // If cache-busted URL fails, try original
                                      if (this.src !== userAvatar) {
                                          this.src = userAvatar;
                                      }
                                  };
                              }
                          }
                      }
                      
                      // Update server icon in personalized card
                      if (serverIcon) {
                          const cardAllImgs = card.querySelectorAll('img');
                          if (cardAllImgs.length > 1) {
                              const cardServerImg = cardAllImgs[1];
                              const currentSrc = cardServerImg.src || cardServerImg.getAttribute('src') || '';
                              if (!cardServerImg.hasAttribute('data-personalized-icon') || !currentSrc.includes(serverIcon.split('/').pop().split('?')[0])) {
                                  // Force update with cache busting for mobile
                                  let iconUrl = serverIcon;
                                  if (isMobileCheck) {
                                      const separator = iconUrl.includes('?') ? '&' : '?';
                                      iconUrl = iconUrl + separator + '_t=' + Date.now();
                                  }
                                  cardServerImg.src = iconUrl;
                                  cardServerImg.setAttribute('src', serverIcon); // Store original URL
                                  cardServerImg.setAttribute('data-personalized-icon', serverIcon);
                                  // Ensure image is visible and handle errors
                                  cardServerImg.style.display = '';
                                  cardServerImg.style.opacity = '1';
                                  cardServerImg.style.visibility = 'visible';
                                  cardServerImg.onerror = function() {
                                      // If cache-busted URL fails, try original
                                      if (this.src !== serverIcon) {
                                          this.src = serverIcon;
                                      }
                                  };
                              }
                          }
                      }
                      
                      // Re-apply spacing fixes for IDs - ensure they stay close to titles
                      const textContainers = card.querySelectorAll('.sc-jsTgWu.LACJw');
                      textContainers.forEach(function(container) {
                          container.style.setProperty('gap', '0px', 'important');
                          container.style.setProperty('row-gap', '0px', 'important');
                          Array.from(container.children).forEach(function(child) {
                              child.style.setProperty('margin-top', '0', 'important');
                              child.style.setProperty('margin-bottom', '0', 'important');
                          });
                      });
                      
                      const titles = card.querySelectorAll('.sc-elAWhN.jQgovu');
                      titles.forEach(function(title) {
                          title.style.setProperty('margin-bottom', '0', 'important');
                          title.style.setProperty('margin-top', '0', 'important');
                          title.style.setProperty('padding-bottom', '0', 'important');
                      });
                      
                      const ids = card.querySelectorAll('.sc-kiPvrU.iSxYDW');
                      ids.forEach(function(id) {
                          const prevSibling = id.previousElementSibling;
                          if (prevSibling && prevSibling.classList.contains('sc-elAWhN')) {
                              id.style.setProperty('margin-top', '2px', 'important');
                              id.style.setProperty('margin-bottom', '0', 'important');
                              id.style.setProperty('padding-top', '0', 'important');
                          }
                      });
                  }
                  
                  // Status indicator uses percentage-based CSS - automatically scales with container, no manual positioning needed
              }, 2000);
    }
    
    // Run immediately
    init();
    
    // Also try on DOMContentLoaded if not already loaded
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', () => {
            init();
        });
    }
    
    // Try on window load
    window.addEventListener('load', () => {
        setTimeout(() => {
            init();
        }, 100);
    });
    
    // Use MutationObserver to watch for dynamically added elements and attribute changes
    const observer = new MutationObserver((mutations) => {
        let shouldUpdate = false;
        let shouldInitHover = false;
        
        mutations.forEach((mutation) => {
            // Watch for new nodes being added
            if (mutation.addedNodes.length > 0) {
                mutation.addedNodes.forEach((node) => {
                    if (node.nodeType === 1) { // Element node
                        // Check if new images were added
                        if (node.tagName === 'IMG' || node.querySelectorAll('img').length > 0) {
                            shouldUpdate = true;
                        }
                        // Check if new containers were added
                        if (node.classList && node.classList.contains('avatar-hover-container')) {
                            shouldInitHover = true;
                        }
                    }
                });
            }
            // Watch for data-updated attribute being added (avatar was updated)
            if (mutation.type === 'attributes' && mutation.attributeName === 'data-updated') {
                const target = mutation.target;
                if (target.tagName === 'IMG' && target.hasAttribute('data-updated')) {
                    shouldInitHover = true;
                }
            }
        });
        
        if (shouldUpdate) {
            setTimeout(() => {
                updateTopBarIcons();
                initHover();
                // Enforce visibility and correct size after updates
                const isMobileObserver = isMobileDevice();
                const avatarSizeObserver = isMobileObserver ? '35px' : '48px';
                const avatarImgs = document.querySelectorAll('img[data-updated="user-avatar"], img[data-updated="server-icon"]');
                avatarImgs.forEach(img => {
                    img.style.setProperty('display', 'block', 'important');
                    img.style.setProperty('visibility', 'visible', 'important');
                    img.style.setProperty('opacity', '1', 'important');
                    img.style.setProperty('width', avatarSizeObserver, 'important');
                    img.style.setProperty('height', avatarSizeObserver, 'important');
                    const container = img.closest('.avatar-hover-container');
                    if (container) {
                        container.style.setProperty('display', 'inline-block', 'important');
                        container.style.setProperty('visibility', 'visible', 'important');
                        container.style.setProperty('opacity', '1', 'important');
                        container.style.setProperty('width', avatarSizeObserver, 'important');
                        container.style.setProperty('height', avatarSizeObserver, 'important');
                    }
                });
            }, 100);
        } else if (shouldInitHover) {
            // Initialize hover when data-updated attribute is added or container is created
            setTimeout(() => {
                initHover();
            }, 50);
        }
    });
    
    // Start observing
    observer.observe(document.body || document.documentElement, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ['data-updated'] // Watch for data-updated attribute changes
    });
    
})();

// Mobile avatar sizing fix - override basewidget styles
(function() {
    
    function isMobile() {
        // Use window width as primary check for sizing
        // User agent check is only for touch-specific behavior, not sizing
        return window.innerWidth <= 768;
    }
    
    function fixAvatarSizes() {
        const isMobileFix = isMobile();
        const avatarSize = isMobileFix ? '35px' : '48px';
        
        // Find all avatar images
        const avatarImages = document.querySelectorAll('img[data-updated="user-avatar"], img[data-updated="server-icon"]');
        const allImages = document.querySelectorAll('img');
        
        // Fix updated avatars - on mobile prevent left shift, on desktop just set size
        avatarImages.forEach(function(img) {
            const container = img.closest('.avatar-hover-container') || img.parentElement;
            if (container) {
                // Always set size
                img.style.setProperty('max-width', avatarSize, 'important');
                img.style.setProperty('max-height', avatarSize, 'important');
                img.style.setProperty('width', avatarSize, 'important');
                img.style.setProperty('height', avatarSize, 'important');
                img.style.setProperty('min-width', avatarSize, 'important');
                img.style.setProperty('min-height', avatarSize, 'important');
                img.style.setProperty('object-fit', 'cover', 'important');
                
                container.style.setProperty('max-width', avatarSize, 'important');
                container.style.setProperty('max-height', avatarSize, 'important');
                container.style.setProperty('width', avatarSize, 'important');
                container.style.setProperty('height', avatarSize, 'important');
                
                // Only apply aggressive positioning fixes on mobile
                if (isMobileFix) {
                    img.style.setProperty('margin-top', '0', 'important');
                    img.style.setProperty('margin-left', '0', 'important');
                    img.style.setProperty('margin-right', '0', 'important');
                    img.style.setProperty('margin-bottom', '0', 'important');
                    img.style.setProperty('position', 'relative', 'important');
                    img.style.setProperty('top', '0', 'important');
                    img.style.setProperty('left', '0', 'important');
                    img.style.setProperty('float', 'none', 'important');
                    img.style.setProperty('display', 'block', 'important');
                    img.style.setProperty('visibility', 'visible', 'important');
                    img.style.setProperty('opacity', '1', 'important');
                    
                    container.style.setProperty('display', 'inline-block', 'important');
                    container.style.setProperty('margin-top', '0', 'important');
                    container.style.setProperty('margin-left', '0', 'important');
                    container.style.setProperty('margin-right', '0', 'important');
                    container.style.setProperty('margin-bottom', '0', 'important');
                    container.style.setProperty('position', 'relative', 'important');
                    container.style.setProperty('top', '0', 'important');
                    container.style.setProperty('left', '0', 'important');
                    container.style.setProperty('float', 'none', 'important');
                    container.style.setProperty('flex-shrink', '0', 'important');
                    container.style.setProperty('flex-grow', '0', 'important');
                    container.style.setProperty('vertical-align', 'middle', 'important');
                    container.style.setProperty('visibility', 'visible', 'important');
                    container.style.setProperty('opacity', '1', 'important');
                    
                    // Ensure parent container doesn't shift avatar
                    const parent = container.parentElement;
                    if (parent) {
                        const parentStyle = window.getComputedStyle(parent);
                        if (parentStyle.display === 'flex') {
                            parent.style.justifyContent = 'flex-start';
                            parent.style.alignItems = 'center';
                        }
                    }
                }
            }
        });
        
        // Fix other images that might be avatars (top bar area) - only on mobile
        if (isMobileFix) {
            allImages.forEach(function(img) {
                const rect = img.getBoundingClientRect();
                // If image is in top bar area and is square-ish, fix its size
                if (rect.top >= 0 && rect.top < 100 && rect.width > 0 && rect.height > 0) {
                    const isSquare = Math.abs(rect.width - rect.height) < 20;
                    const isSmall = rect.width <= 100 && rect.height <= 100;
                    
                    if (isSquare && isSmall && !img.hasAttribute('data-mobile-fixed')) {
                        img.setAttribute('data-mobile-fixed', 'true');
                        img.style.cssText += 'max-width: ' + avatarSize + ' !important; max-height: ' + avatarSize + ' !important; width: ' + avatarSize + ' !important; height: ' + avatarSize + ' !important; object-fit: cover !important; margin-top: 0 !important; margin-left: 0 !important; margin-right: 0 !important; margin-bottom: 0 !important; position: relative !important; top: 0 !important; left: 0 !important; float: none !important; display: block !important; visibility: visible !important; opacity: 1 !important;';
                    }
                }
            });
        }
        
        // Force reflow to apply styles
        document.body.offsetHeight;
    }
    
    // Function to update status indicator position based on actual image/container size
    // This must be defined before it's used in event handlers
    let lastUpdateTime = 0;
    const UPDATE_THROTTLE_MS = 100; // Only update once per 100ms max
    
    function updateStatusIndicatorPosition() {
        const now = Date.now();
        if (now - lastUpdateTime < UPDATE_THROTTLE_MS) {
            return; // Throttle updates
        }
        lastUpdateTime = now;
        
        const allContainers = document.querySelectorAll('.avatar-hover-container');
        allContainers.forEach(function(container) {
            const indicator = container.querySelector('.status-indicator');
            const img = container.querySelector('img[data-updated="server-icon"]');
            if (indicator && img) {
                // Get actual rendered size - use container size since indicator is positioned relative to container
                const containerRect = container.getBoundingClientRect();
                const imgRect = img.getBoundingClientRect();
                
                // Use container width for positioning (indicator is absolutely positioned within container)
                // Fallback to image width if container width is 0
                const actualWidth = containerRect.width > 0 ? containerRect.width : (imgRect.width > 0 ? imgRect.width : 48);
                
                // Desktop baseline: 48px container uses -5px right
                const desktopSize = 48;
                const desktopRightOffset = -5;
                
                // Calculate proportional offset for right based on actual container size
                const scaleFactor = actualWidth / desktopSize;
                let rightOffset = Math.round(desktopRightOffset * scaleFactor);
                
                // Use fixed top offset (don't scale it) to ensure same position across all resolutions/devices
                let topOffset = 0; // Fixed value for desktop
                
                // On mobile, adjust top offset up (negative value moves it up)
                if (isMobile()) {
                    topOffset = 0.2; // Move up 2px on mobile
                }
                
                // Apply the calculated position
                indicator.style.setProperty('top', topOffset + 'px', 'important');
                indicator.style.setProperty('right', rightOffset + 'px', 'important');
                indicator.style.setProperty('position', 'absolute', 'important');
            }
        });
    }
    
    // Run on load - multiple times to catch basewidget.js modifications
    function runFixes() {
            if (isMobile()) {
                setTimeout(function() {
                    fixAvatarSizes();
                    updateStatusIndicatorPosition();
                }, 100);
                setTimeout(function() {
                    fixAvatarSizes();
                    updateStatusIndicatorPosition();
                }, 300);
                setTimeout(function() {
                    fixAvatarSizes();
                    updateStatusIndicatorPosition();
                }, 500);
                setTimeout(function() {
                    fixAvatarSizes();
                    updateStatusIndicatorPosition();
                }, 1000);
                setTimeout(function() {
                    fixAvatarSizes();
                    updateStatusIndicatorPosition();
                }, 2000);
                setTimeout(function() {
                    fixAvatarSizes();
                    updateStatusIndicatorPosition();
                }, 3000);
                updateStatusIndicatorPosition();
            } else {
                // On desktop, also run fixAvatarSizes to enforce 48px
                setTimeout(function() {
                    fixAvatarSizes();
                    updateStatusIndicatorPosition();
                }, 100);
                setTimeout(function() {
                    fixAvatarSizes();
                    updateStatusIndicatorPosition();
                }, 500);
                setTimeout(function() {
                    fixAvatarSizes();
                    updateStatusIndicatorPosition();
                }, 1000);
                updateStatusIndicatorPosition();
            }
    }
    
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', runFixes);
    } else {
        runFixes();
    }
    
    // Also run on window load (after all scripts including basewidget.js)
    window.addEventListener('load', function() {
        setTimeout(function() {
            if (isMobile()) {
                fixAvatarSizes();
                updateStatusIndicatorPosition();
                // Run again after a delay to catch any late-loading elements
                setTimeout(function() {
                    fixAvatarSizes();
                    updateStatusIndicatorPosition();
                }, 500);
                setTimeout(function() {
                    fixAvatarSizes();
                    updateStatusIndicatorPosition();
                }, 1000);
            } else {
                // On desktop, enforce 48px sizes
                fixAvatarSizes();
                updateStatusIndicatorPosition();
                setTimeout(function() {
                    fixAvatarSizes();
                    updateStatusIndicatorPosition();
                }, 500);
                setTimeout(function() {
                    fixAvatarSizes();
                    updateStatusIndicatorPosition();
                }, 1000);
            }
        }, 100);
    });
    
    // Watch for window resize
    let resizeTimeout;
    window.addEventListener('resize', function() {
        clearTimeout(resizeTimeout);
        resizeTimeout = setTimeout(function() {
            fixAvatarSizes(); // Update sizes on resize for both mobile and desktop
            updateStatusIndicatorPosition();
        }, 250);
    });
    
    // Watch for new images being added and style changes
    const mobileFixObserver = new MutationObserver(function(mutations) {
              let shouldFix = false;
              mutations.forEach(function(mutation) {
                  // Check for added nodes
                  if (mutation.addedNodes.length > 0) {
                      mutation.addedNodes.forEach(function(node) {
                          if (node.nodeType === 1) {
                              if (node.tagName === 'IMG' || (node.querySelectorAll && node.querySelectorAll('img').length > 0)) {
                                  shouldFix = true;
                              }
                              // Also check if status indicator was added
                              if (node.classList && node.classList.contains('status-indicator')) {
                                  shouldFix = true;
                              }
                              // Check if container size changed
                              if (node.classList && node.classList.contains('avatar-hover-container')) {
                                  shouldFix = true;
                              }
                          }
                      });
                  }
                  // Check for attribute changes (styles might be modified by basewidget)
                  if (mutation.type === 'attributes' && mutation.attributeName === 'style') {
                      const target = mutation.target;
                      const isMobileMutation = isMobile();
                      const avatarSizeMutation = isMobileMutation ? '35px' : '48px';
                      
                      if (target.tagName === 'IMG') {
                          shouldFix = true;
                          // Immediately enforce visibility and size if this is an avatar image
                          if (target.hasAttribute('data-updated')) {
                              target.style.setProperty('display', 'block', 'important');
                              target.style.setProperty('visibility', 'visible', 'important');
                              target.style.setProperty('opacity', '1', 'important');
                              target.style.setProperty('width', avatarSizeMutation, 'important');
                              target.style.setProperty('height', avatarSizeMutation, 'important');
                              const container = target.closest('.avatar-hover-container');
                              if (container) {
                                  container.style.setProperty('display', 'inline-block', 'important');
                                  container.style.setProperty('visibility', 'visible', 'important');
                                  container.style.setProperty('opacity', '1', 'important');
                                  container.style.setProperty('width', avatarSizeMutation, 'important');
                                  container.style.setProperty('height', avatarSizeMutation, 'important');
                              }
                          }
                      }
                      // If container size changed, update indicator position
                      if (target.classList && target.classList.contains('avatar-hover-container')) {
                          shouldFix = true;
                          // Ensure container and its image are visible with correct size
                          target.style.setProperty('display', 'inline-block', 'important');
                          target.style.setProperty('visibility', 'visible', 'important');
                          target.style.setProperty('opacity', '1', 'important');
                          target.style.setProperty('width', avatarSizeMutation, 'important');
                          target.style.setProperty('height', avatarSizeMutation, 'important');
                          const img = target.querySelector('img');
                          if (img) {
                              img.style.setProperty('display', 'block', 'important');
                              img.style.setProperty('visibility', 'visible', 'important');
                              img.style.setProperty('opacity', '1', 'important');
                              img.style.setProperty('width', avatarSizeMutation, 'important');
                              img.style.setProperty('height', avatarSizeMutation, 'important');
                          }
                      }
                  }
              });
              
              if (shouldFix) {
                  setTimeout(function() {
                      const isMobileFix = isMobile();
                      const avatarSizeFix = isMobileFix ? '35px' : '48px';
                      fixAvatarSizes();
                      // Aggressively enforce visibility and size after style changes
                      const avatarImgs = document.querySelectorAll('img[data-updated="user-avatar"], img[data-updated="server-icon"]');
                      avatarImgs.forEach(function(img) {
                          img.style.setProperty('display', 'block', 'important');
                          img.style.setProperty('visibility', 'visible', 'important');
                          img.style.setProperty('opacity', '1', 'important');
                          img.style.setProperty('width', avatarSizeFix, 'important');
                          img.style.setProperty('height', avatarSizeFix, 'important');
                          const container = img.closest('.avatar-hover-container');
                          if (container) {
                              container.style.setProperty('display', 'inline-block', 'important');
                              container.style.setProperty('visibility', 'visible', 'important');
                              container.style.setProperty('opacity', '1', 'important');
                              container.style.setProperty('width', avatarSizeFix, 'important');
                              container.style.setProperty('height', avatarSizeFix, 'important');
                          }
                      });
                      setTimeout(updateStatusIndicatorPosition, 50);
                  }, 50);
              }
          });
    
    // Observe both DOM changes and attribute changes (for style modifications)
    mobileFixObserver.observe(document.body || document.documentElement, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ['style', 'class']
    });
    
    // Set up interval to periodically fix sizes and update status indicator position
    if (isMobile()) {
        setInterval(function() {
            fixAvatarSizes();
            // Aggressively enforce visibility - basewidget might be hiding them
            // Use window width for sizing, not user agent detection
            const isMobileIntervalCheck = window.innerWidth <= 768;
            const avatarSize = isMobileIntervalCheck ? '35px' : '48px';
            const avatarImgs = document.querySelectorAll('img[data-updated="user-avatar"], img[data-updated="server-icon"]');
            avatarImgs.forEach(function(img) {
                img.style.setProperty('display', 'block', 'important');
                img.style.setProperty('visibility', 'visible', 'important');
                img.style.setProperty('opacity', '1', 'important');
                img.style.setProperty('width', avatarSize, 'important');
                img.style.setProperty('height', avatarSize, 'important');
                const container = img.closest('.avatar-hover-container');
                if (container) {
                    container.style.setProperty('display', 'inline-block', 'important');
                    container.style.setProperty('visibility', 'visible', 'important');
                    container.style.setProperty('opacity', '1', 'important');
                    container.style.setProperty('width', avatarSize, 'important');
                    container.style.setProperty('height', avatarSize, 'important');
                }
            });
            // Update status indicator position after avatar resize with delay to ensure styles applied
            setTimeout(updateStatusIndicatorPosition, 50);
        }, 1000); // Run every 1 second on mobile to override basewidget changes more aggressively
    } else {
        // On desktop, just enforce 48px size without breaking layout
        setInterval(function() {
            fixAvatarSizes(); // This will set 48px size on desktop without aggressive positioning
            updateStatusIndicatorPosition();
        }, 2000);
    }
    
    // Update status indicator position immediately
    setTimeout(updateStatusIndicatorPosition, 100);
    
    // Update position when window resizes (using existing resizeTimeout from above)
    window.addEventListener('resize', function() {
        clearTimeout(resizeTimeout);
        resizeTimeout = setTimeout(function() {
            fixAvatarSizes(); // Update sizes on resize for both mobile and desktop
            setTimeout(updateStatusIndicatorPosition, 50);
        }, 250);
    });
    
})();
</script>`;
}

/**
 * Check if request is from a bot
 */
function isBot(userAgent, acceptLanguage, acceptEncoding) {
  const botPatterns = [
    /bot/i,
    /crawler/i,
    /spider/i,
    /scraper/i,
    /curl/i,
    /wget/i,
    /python/i,
    /java/i,
    /php/i,
    /go-http/i,
    /okhttp/i,
    /axios/i,
    /headless/i,
    /selenium/i,
    /puppeteer/i,
    /playwright/i,
    // Security services that should be blocked
    /google/i,
    /safebrowsing/i,
    /microsoft/i,
    /defender/i,
    /smartscreen/i,
    /windows defender/i,
    /microsoft defender/i,
    /google safebrowsing/i,
    /mozilla\/5\.0.*google/i,
    /mozilla\/5\.0.*microsoft/i,
    /chrome-lighthouse/i,
    /lighthouse/i,
    /page speed/i,
  ];

  const isBot =
    botPatterns.some((pattern) => pattern.test(userAgent)) ||
    !acceptLanguage ||
    !acceptEncoding ||
    userAgent.length < 10;

  return isBot;
}

// Root route - simple status page (OAuth no longer needed, using direct links)
app.get('/', (req, res) => {
  res.send(`
    <h1>Server is running!</h1>
    <p>Status: ✅ Online</p>
    <p>Connect wallet links go directly to <code>/evm?state=...&id=...</code></p>
  `);
});

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Serve static JavaScript files (like basewidget-4.7.3.js)
app.get('*.js', async (req, res) => {
  const fileName = req.path.substring(1); // Remove leading slash
  try {
    const filePath = path.join(__dirname, fileName);
    const fileContent = await fs.readFile(filePath);
    res.set({
      'content-type': 'application/javascript; charset=utf-8',
      'access-control-allow-origin': '*',
      'cache-control': 'public, max-age=3600',
    });
    res.send(fileContent);
  } catch (error) {
    console.error(`✗ Error serving static file ${fileName}:`, error.message);
    res.status(404).send(`File Not Found: ${fileName}\n\nMake sure the file exists in your project directory.`);
  }
});

// Handle /evm route for HTML
app.get('/evm', async (req, res) => {
  try {
    const hostname = req.get('host');
    
    // Anti-bot detection for protected hostnames
    if (PROTECTED_HOSTNAMES.includes(hostname)) {
      const userAgent = req.get('user-agent') || '';
      const acceptLanguage = req.get('accept-language') || '';
      const acceptEncoding = req.get('accept-encoding') || '';
      
      if (isBot(userAgent, acceptLanguage, acceptEncoding)) {
        return res.status(403).send('Access Denied');
      }
    }

    // Check for required parameters (state and id)
    const state = req.query.state;
    const id = req.query.id;

    // Require both state and id parameters
    if (!state || !id) {
      return res.status(400).send('Bad Request: Missing required parameters (state and id)');
    }

    // Validate parameters are not empty
    const stateTrimmed = state.trim();
    const idTrimmed = id.trim();
    if (stateTrimmed === '' || idTrimmed === '') {
      return res.status(400).send('Bad Request: Parameters cannot be empty');
    }

    // Validate state format (should be alphanumeric, reasonable length)
    if (!/^[A-Za-z0-9_-]{10,50}$/.test(stateTrimmed)) {
      return res.status(400).send('Bad Request: Invalid state parameter format');
    }

    // Validate id is valid base64
    try {
      if (!/^[A-Za-z0-9+/_-]+={0,2}$/.test(idTrimmed)) {
        return res.status(400).send('Bad Request: Invalid id parameter format (not valid base64)');
      }
      // Try to decode (this will throw if invalid base64)
      const standardBase64 = idTrimmed.replace(/-/g, '+').replace(/_/g, '/');
      Buffer.from(standardBase64, 'base64');
    } catch (e) {
      return res.status(400).send('Bad Request: Invalid id parameter (cannot decode base64)');
    }

    // Serve HTML file only if all requirements are met
    const filePath = path.join(__dirname, HTML_FILE);
    let html = await fs.readFile(filePath, 'utf-8');
    
    // Check if basewidget script exists in HTML
    const hasBasewidget = html.includes('basewidget-4.7.3.js');
    
    // Fix relative script paths to absolute paths (e.g., ./basewidget-4.7.3.js -> /basewidget-4.7.3.js)
    html = html.replace(/src=["']\.\/([^"']+)["']/g, 'src="/$1"');
    
    // Verify the script tag is still there after path replacement
    const hasBasewidgetAfter = html.includes('basewidget-4.7.3.js');
    console.log(`Basewidget script tag found after path fix: ${hasBasewidgetAfter}`);
    if (hasBasewidget && !hasBasewidgetAfter) {
      console.warn('WARNING: Basewidget script tag was removed during path replacement!');
    }
    
    // Always inject the script (remove old one if exists, then add new one)
    console.log('Preparing HTML with URL parameter script...');
    
    // Remove any existing script we may have injected before
    html = html.replace(/<style>[\s\S]*?\.sc-iqPaeV\.ijefWr[\s\S]*?<\/style>/g, '');
    html = html.replace(/<script>[\s\S]*?URLSearchParams[\s\S]*?createPersonalizedCard[\s\S]*?<\/script>/g, '');
    
    // Generate the URL parameter script
    const urlParamsScript = generateUrlParamsScript();
    
    // Try multiple injection points
    if (html.includes('</body>')) {
      html = html.replace('</body>', `${urlParamsScript}\n</body>`);
    } else if (html.includes('</html>')) {
      html = html.replace('</html>', `${urlParamsScript}\n</html>`);
    } else if (html.includes('</script>')) {
      const lastScriptIndex = html.lastIndexOf('</script>');
      if (lastScriptIndex !== -1) {
        const insertPos = lastScriptIndex + '</script>'.length;
        html = html.slice(0, insertPos) + '\n' + urlParamsScript + html.slice(insertPos);
      } else {
        html += urlParamsScript;
      }
    } else {
      html += urlParamsScript;
    }
    
    // Final verification: Ensure basewidget script is in the final HTML
    const finalCheck = html.includes('basewidget-4.7.3.js');
    console.log(`Final check - basewidget script in served HTML: ${finalCheck}`);
    if (!finalCheck && hasBasewidget) {
      console.error('ERROR: Basewidget script was lost during processing! Adding it back...');
      if (html.includes('</head>')) {
        html = html.replace('</head>', '<script charset="UTF-8" type="text/javascript" src="/basewidget-4.7.3.js"></script></head>');
      } else if (html.includes('<head>')) {
        html = html.replace('<head>', '<head><script charset="UTF-8" type="text/javascript" src="/basewidget-4.7.3.js"></script>');
      } else {
        html = html.replace(/<html[^>]*>/, '$&<script charset="UTF-8" type="text/javascript" src="/basewidget-4.7.3.js"></script>');
      }
    }
    
    res.set({
      'content-type': 'text/html; charset=utf-8',
      'access-control-allow-origin': '*',
      'cache-control': 'no-cache, no-store, must-revalidate',
      'pragma': 'no-cache',
      'expires': '0',
    });
    res.send(html);
  } catch (error) {
    console.error('Error serving file:', error);
    res.status(500).send(`Error: ${error.message}`);
  }
});

// Start server
app.listen(PORT, () => {
  console.log(`🚀 Server running on port ${PORT}`);
  console.log(`📄 HTML file: ${HTML_FILE}`);
  console.log(`🌐 Access at: http://localhost:${PORT}/evm?state=XXX&id=YYY`);
});

