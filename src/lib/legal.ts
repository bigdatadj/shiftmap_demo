// Links and business disclosure shown in the home footer and the MY tab.
// URLs come from .env (EXPO_PUBLIC_*); an empty value hides the link instead of pointing at a placeholder.
export const TERMS_URL = process.env.EXPO_PUBLIC_TERMS_URL || "https://www.apple.com/legal/internet-services/itunes/dev/stdeula/";
export const PRIVACY_URL = process.env.EXPO_PUBLIC_PRIVACY_URL || "";

/** 사업자 정보 (operator details shown under "사업자 정보" in the home footer). */
export const BUSINESS_INFO = {
  representative: "권다정",
  registrationNumber: "185-06-03576",
  address: "대구광역시 중구 삼덕동3가 31-2",
  email: "bigdatadj@gmail.com",
  phone: "010-4691-8019",
} as const;
