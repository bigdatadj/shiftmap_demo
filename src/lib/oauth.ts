// Social sign-in for the app.
// - Kakao & Google: Supabase OAuth in a secure in-app browser session (ASWebAuthenticationSession /
//   Custom Tabs). Kakao's page offers "카카오톡으로 로그인", which opens the KakaoTalk app when installed.
// - Apple: native Sign in with Apple sheet → Supabase signInWithIdToken (iOS only).
import * as AppleAuthentication from "expo-apple-authentication";
import { makeRedirectUri } from "expo-auth-session";
import * as Crypto from "expo-crypto";
import * as WebBrowser from "expo-web-browser";
import { Platform } from "react-native";
import { supabase } from "./supabase";

WebBrowser.maybeCompleteAuthSession();

/** Deep link Supabase sends users back to. Add it to Supabase → Auth → URL Configuration → Redirect URLs. */
export const authRedirectUrl = makeRedirectUri({ scheme: "shiftmap", path: "auth-callback" });

export class AuthCancelledError extends Error {
  constructor() {
    super("cancelled");
  }
}

export type SocialProvider = "kakao" | "google" | "apple";

export const appleAvailable = () =>
  Platform.OS === "ios" ? AppleAuthentication.isAvailableAsync() : Promise.resolve(false);

function readParams(url: string) {
  const out: Record<string, string> = {};
  const [base, hash = ""] = url.split("#");
  const query = base.includes("?") ? base.slice(base.indexOf("?") + 1) : "";
  for (const part of [query, hash]) {
    for (const [k, v] of new URLSearchParams(part)) out[k] = v;
  }
  return out;
}

/** Finish a sign-in / email-confirm / password-reset deep link (…?code=…). Returns true if a session was set. */
export async function completeAuthFromUrl(url: string): Promise<boolean> {
  const p = readParams(url);
  if (p.error_description || p.error) throw new Error(p.error_description || p.error);
  if (p.code) {
    const { error } = await supabase.auth.exchangeCodeForSession(p.code);
    if (error) throw error;
    return true;
  }
  if (p.access_token && p.refresh_token) {
    const { error } = await supabase.auth.setSession({ access_token: p.access_token, refresh_token: p.refresh_token });
    if (error) throw error;
    return true;
  }
  return false;
}

async function oauth(provider: "kakao" | "google") {
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider,
    options: {
      redirectTo: authRedirectUrl,
      skipBrowserRedirect: true,
      queryParams: provider === "google" ? { prompt: "select_account" } : undefined,
    },
  });
  if (error) throw error;
  const res = await WebBrowser.openAuthSessionAsync(data.url, authRedirectUrl);
  if (res.type !== "success") throw new AuthCancelledError();
  const ok = await completeAuthFromUrl(res.url);
  if (!ok) throw new Error("No sign-in code was returned.");
}

async function apple() {
  const rawNonce = Crypto.randomUUID();
  const hashedNonce = await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, rawNonce);
  let credential: AppleAuthentication.AppleAuthenticationCredential;
  try {
    credential = await AppleAuthentication.signInAsync({
      requestedScopes: [
        AppleAuthentication.AppleAuthenticationScope.FULL_NAME,
        AppleAuthentication.AppleAuthenticationScope.EMAIL,
      ],
      nonce: hashedNonce,
    });
  } catch (e) {
    if ((e as { code?: string }).code === "ERR_REQUEST_CANCELED") throw new AuthCancelledError();
    throw e;
  }
  if (!credential.identityToken) throw new Error("Apple didn't return an identity token.");
  const { error } = await supabase.auth.signInWithIdToken({ provider: "apple", token: credential.identityToken, nonce: rawNonce });
  if (error) throw error;
  // Apple shares the name only on the very first sign-in — keep it.
  const name = [credential.fullName?.givenName, credential.fullName?.familyName].filter(Boolean).join(" ");
  if (name) await supabase.auth.updateUser({ data: { full_name: name } });
}

export async function signInWithProvider(provider: SocialProvider) {
  if (provider === "apple") return apple();
  return oauth(provider);
}
