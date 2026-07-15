import { getMerchantByReferralCode, logReferralClick } from './db';

// Helper to set a cookie with expiry
function setCookie(name: string, value: string, days: number) {
  const expires = new Date();
  expires.setTime(expires.getTime() + days * 24 * 60 * 60 * 1000);
  document.cookie = `${name}=${value};expires=${expires.toUTCString()};path=/;SameSite=Lax`;
}

// Helper to get a cookie
export function getCookie(name: string): string | null {
  if (typeof document === 'undefined') return null;
  const nameEQ = name + '=';
  const ca = document.cookie.split(';');
  for (let i = 0; i < ca.length; i++) {
    let c = ca[i];
    while (c.charAt(0) === ' ') c = c.substring(1, c.length);
    if (c.indexOf(nameEQ) === 0) return c.substring(nameEQ.length, c.length);
  }
  return null;
}

export async function trackReferral(refCode: string, productId?: string) {
  if (typeof window === 'undefined') return;
  
  try {
    const merchant = await getMerchantByReferralCode(refCode);
    if (merchant) {
      // Store in cookies and localStorage for 7 days
      setCookie('ref_code', refCode, 7);
      setCookie('ref_merchant_id', merchant.id, 7);
      localStorage.setItem('ref_code', refCode);
      localStorage.setItem('ref_merchant_id', merchant.id);
      localStorage.setItem('ref_timestamp', Date.now().toString());

      // Log the click
      const sessionId = getOrCreateSessionId();
      await logReferralClick(merchant.id, productId || 'catalog', sessionId);
      console.log(`Successfully tracked referral: ${refCode}`);
    }
  } catch (err) {
    console.error('Error tracking referral:', err);
  }
}

export function getActiveReferral(): { code: string; merchantId: string } | null {
  if (typeof window === 'undefined') return null;

  // Try reading cookies first
  const cookieCode = getCookie('ref_code');
  const cookieMerchantId = getCookie('ref_merchant_id');

  if (cookieCode && cookieMerchantId) {
    return { code: cookieCode, merchantId: cookieMerchantId };
  }

  // Fallback to localStorage if cookie expired but storage hasn't
  const storageCode = localStorage.getItem('ref_code');
  const storageMerchantId = localStorage.getItem('ref_merchant_id');
  const storageTimestamp = localStorage.getItem('ref_timestamp');

  if (storageCode && storageMerchantId && storageTimestamp) {
    const age = Date.now() - parseInt(storageTimestamp, 10);
    const sevenDaysMs = 7 * 24 * 60 * 60 * 1000;
    if (age < sevenDaysMs) {
      return { code: storageCode, merchantId: storageMerchantId };
    }
  }

  return null;
}

export function clearReferral() {
  if (typeof window === 'undefined') return;
  setCookie('ref_code', '', -1);
  setCookie('ref_merchant_id', '', -1);
  localStorage.removeItem('ref_code');
  localStorage.removeItem('ref_merchant_id');
  localStorage.removeItem('ref_timestamp');
}

function getOrCreateSessionId(): string {
  if (typeof window === 'undefined') return '';
  let sessionId = localStorage.getItem('session_id');
  if (!sessionId) {
    sessionId = 'sess_' + Math.random().toString(36).substring(2, 11);
    localStorage.setItem('session_id', sessionId);
  }
  return sessionId;
}
