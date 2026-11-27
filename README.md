# ShiftMap 앱 (iOS · Android)

Lovable의 **ShiftMap Australia** 웹앱을 Expo(React Native) 네이티브 앱으로 옮긴 프로젝트예요.
화면과 기능은 웹과 같고, 출시에 필요한 기능 세 가지를 추가했어요.

- **로그인:** 카카오, Apple, Google, 이메일
- **결제:** Apple·Google 인앱결제 (RevenueCat)
- **언어:** 한국어·영어 (기기 언어가 한국어면 한국어로 시작)

---

## ⚠️ 먼저 확인할 것 (비용과 카드 등록)

| 항목 | 비용 | 카드 등록 |
|---|---|---|
| Apple Developer Program | 연 $99 | 필요 |
| Google Play 개발자 계정 | 1회 $25 | 필요 |
| Supabase | 무료로 개발 가능. 출시 후 Pro는 월 $25부터 | 무료는 불필요, Pro는 필요 |
| RevenueCat | 월 매출 $2,500까지 무료, 그 이상은 매출의 1% | 무료 구간은 불필요 |
| Expo(EAS) 빌드 | 무료 플랜은 매월 빌드 횟수 제한 | 무료는 불필요 |
| 스토어 수수료 | Apple·Google 각 15% (Apple은 Small Business Program 신청 필수, 안 하면 30%) | — |

- **Expo Go 앱으로는 실행되지 않아요.** 지도, 인앱결제, Apple 로그인이 네이티브 모듈이라서 *개발용 빌드*(development build)가 필요해요.
- **Lovable의 ShiftMap 웹사이트가 Lovable Cloud에 그대로 남아 있으면 DB가 두 개로 갈라져요.** 앱은 새 Supabase를 써요. 웹도 계속 운영하려면 웹도 새 Supabase로 연결해야 해요 (아래 "남은 일" 참고).

---

## 1. 폴더 구조

```
src/app/            화면 (expo-router, 파일 하나 = 화면 하나)
  (tabs)/           하단 탭: 홈·일자리·지원내역·메시지·내정보 / 고용주: 내 공고·지원자·근무표
  job/[id]/         공고 상세, 지원서
  employer/         구인 등록, 사업장 프로필, 직원 관리
  auth.tsx          로그인·회원가입 (카카오/Apple/Google/이메일)
  paywall.tsx       요금제·인앱결제
src/lib/            Supabase, 로그인, 구독, 위치, 번역(i18n), 근무표 로직
src/components/     공통 UI
supabase/
  migrations/       DB 구조 (Lovable 마이그레이션 4개 + 앱 출시용 1개)
  functions/        서버 함수 3개 (RevenueCat 웹훅, 결제 직후 동기화, 계정 삭제)
```

---

## 2. Supabase 세팅

> ✅ **완료됨 (2026-11-27):** 프로젝트 `shiftmap` (ref `sncbcrfpiemudaxpeoxq`, 시드니, 무료 플랜)
> - 마이그레이션 6개 적용, 테이블 8개 모두 RLS 적용, 샘플 공고 18개
> - 서버 함수 3개 배포: `revenuecat-webhook`, `sync-subscription`, `delete-account`
> - 아래 1~2단계는 이미 끝났어요. **3~5단계(Redirect URL, 관리자 지정, .env)만 하면 돼요.**
> - 새 프로젝트를 다시 만들 때만 1~2단계를 따라 하세요.

1. https://supabase.com 에서 새 프로젝트를 만들어요. **리전은 Sydney**(호주 사용자 기준)를 고르세요.
2. 터미널에서 실행:
   ```bash
   npm install
   npx supabase login
   npx supabase link --project-ref <프로젝트 ref>
   npx supabase db push                     # migrations 6개 적용 → 테이블 8개 생성
   npx supabase functions deploy revenuecat-webhook
   npx supabase functions deploy sync-subscription
   npx supabase functions deploy delete-account
   ```
3. **Authentication → URL Configuration → Redirect URLs**에 아래 두 개를 추가해요.
   - `shiftmap://auth-callback`
   - `shiftmap://reset-password`
4. **첫 관리자 지정** (공고 승인 권한): 앱에서 가입한 뒤 SQL Editor에서 실행하세요.
   ```sql
   insert into public.user_roles (user_id, role)
   select id, 'admin' from auth.users where email = '내이메일@example.com';
   ```
5. `.env.example`을 `.env`로 복사하고 `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_ANON_KEY`를 채워요.

### 새 마이그레이션(`20261127000000_app_store_launch.sql`)에서 바뀐 점
- **요금제별 열린 공고 수 제한을 서버에서 강제해요.** Free 1개, Starter 5개, Growth 20개, Business 50개. 웹은 브라우저에서만 막고 있었어요.
- **고용주가 자기 공고를 직접 '게시 중'으로 바꾸거나 '인증됨'으로 표시할 수 없어요.** 관리자 승인만 가능해요. 웹에서는 이게 막혀 있지 않았어요.
- 같은 공고에 중복 지원을 할 수 없어요.
- 공고 저장(`saved_jobs`) 테이블을 추가했어요. 웹은 화면에서만 기억하고 있었어요.
- 로그인 기록에 `kakao`를 추가했고, 구독 정보 컬럼(스토어, 상품, 갱신 여부)을 추가했어요.

> 위 규칙은 로컬 Postgres에서 실제 사용자 역할로 테스트했어요. 고용주 셀프 게시 차단, 공고 수 제한, 구독 직접 수정 차단, 중복 지원 차단, 구직자 공고 등록 차단이 모두 의도대로 막혔어요.

---

## 3. 로그인 설정

### 카카오
1. https://developers.kakao.com → 애플리케이션 추가
2. **앱 키 → REST API 키**를 복사해요. 이게 Client ID예요.
3. **카카오 로그인 → 보안 → Client Secret**을 생성하고 **활성화**해요.
4. **카카오 로그인 → 활성화 ON**으로 바꾸고, Redirect URI에 `https://<프로젝트ref>.supabase.co/auth/v1/callback`을 넣어요.
5. **동의항목:** 닉네임, 프로필 사진을 설정해요. 이메일은 보통 **비즈 앱 전환(사업자 정보 등록)**이 필요해요.
   - 이메일을 받지 않을 거라면 Supabase의 Kakao 설정에서 **"Allow users without an email"**을 켜세요. 안 켜면 로그인 오류가 나요.
6. Supabase → **Authentication → Providers → Kakao**에 Client ID와 Secret을 넣고 켜요.

### Apple (iOS 필수: 소셜 로그인이 있으면 Apple 로그인도 있어야 심사를 통과해요)
1. Apple Developer → Identifiers → 앱 Bundle ID에서 **Sign in with Apple**을 켜요.
2. Supabase → Providers → Apple을 켜고, **Client IDs**에 앱 Bundle ID(`com.bigdatadj.shiftmap` 또는 바꾼 값)를 넣어요.
   - 앱은 네이티브 Apple 로그인을 써서 웹용 Services ID와 Secret이 필요 없어요.

### Google
1. Google Cloud Console → OAuth 동의 화면 → **웹 애플리케이션** OAuth 클라이언트를 만들어요.
2. 승인된 리디렉션 URI에 `https://<프로젝트ref>.supabase.co/auth/v1/callback`을 넣어요.
3. Supabase → Providers → Google에 Client ID와 Secret을 넣어요.

---

## 4. 인앱결제 세팅

### 상품 ID (스토어와 RevenueCat에 똑같이 만들어야 해요)

| 요금제 | 대상 | 상품 ID (월 구독) | RevenueCat entitlement | 열린 공고 수 |
|---|---|---|---|---|
| Starter | 고용주 | `shiftmap_starter_monthly` | `starter` | 5 |
| Growth | 고용주 | `shiftmap_growth_monthly` | `growth` | 20 |
| Business | 고용주 | `shiftmap_business_monthly` | `business` | 50 |
| Plus | 구직자 | `shiftmap_plus_monthly` | `plus` | — |

웹에서 쓰던 가격은 A$49, A$99, A$199였어요. 가격은 스토어에서 정하고, 앱은 스토어에서 받은 가격을 그대로 보여줘요(Apple 규정).
웹에 있던 "14일 무료 체험"은 **스토어의 무료 체험(Introductory Offer)**으로 설정하세요. 설정하면 앱 버튼이 자동으로 "무료 체험 시작"으로 바뀌어요.

### App Store Connect
1. 앱 등록 (Bundle ID는 `app.config.ts`의 값과 같게)
2. **비즈니스 → 유료 앱 계약, 세금(W-8BEN), 은행 계좌** 등록. 이게 안 되면 결제 상품이 작동하지 않아요.
3. **Small Business Program** 신청 (수수료 15%)
4. 구독 그룹 하나에 위 4개 상품을 만들어요.

### Google Play Console
1. 앱 만들기 → **수익 창출 → 결제 프로필** 설정
2. 구독 4개를 같은 ID로 만들어요.
3. ⚠️ 신규 개인 개발자 계정은 **비공개 테스트(테스터 모집, 일정 기간 유지)**를 거쳐야 정식 출시할 수 있어요. 일정을 잡을 때 꼭 넣으세요.

### RevenueCat
1. 프로젝트를 만들고 iOS 앱(App Store Connect API Key), Android 앱(Play 서비스 계정)을 연결해요.
2. **Entitlements** 4개: `starter`, `growth`, `business`, `plus`
3. 각 entitlement에 해당 상품을 연결하고, **Offering `default`**에 패키지 4개를 넣어요.
4. **API Keys:** iOS·Android Public SDK key를 `.env`의 `EXPO_PUBLIC_REVENUECAT_IOS_KEY` / `_ANDROID_KEY`에 넣어요.
5. **Integrations → Webhooks**
   - URL: `https://<프로젝트ref>.supabase.co/functions/v1/revenuecat-webhook`
   - Authorization header: 아무 긴 랜덤 문자열
6. 서버 비밀값 등록:
   ```bash
   npx supabase secrets set REVENUECAT_WEBHOOK_AUTH="<위 Authorization 값>" REVENUECAT_SECRET_API_KEY="sk_..."
   ```

**결제 흐름:** 앱에서 구매 → RevenueCat → 웹훅과 `sync-subscription` 함수가 RevenueCat에서 최신 상태를 다시 읽어 `subscriptions` 테이블에 기록 → DB가 공고 수 제한을 적용해요.

---

## 5. 아이폰 + Windows로 첫 실행 (Mac 없이)

> ⚠️ 아이폰 실기기 설치는 **Apple Developer Program(연 $99, 카드 등록)** 가입이 먼저 필요해요. 가입 승인까지 최대 48시간 걸릴 수 있어요.

**Windows에 한 번만 설치:** [Node.js LTS](https://nodejs.org), [Git](https://git-scm.com)

```powershell
git clone https://github.com/bigdatadj/shiftmap_demo
cd shiftmap_demo
npm ci                                   # package-lock 그대로 설치
copy .env.example .env                   # Supabase 값은 이미 들어 있어요

npx eas-cli@latest login                 # Expo 계정 (무료)
npx eas-cli@latest init                  # 출력된 projectId를 app.config.ts의 projectId에 붙여넣기
npx eas-cli@latest device:create         # 아이폰으로 QR 스캔 → 프로필 설치 (기기 등록)
npx eas-cli@latest build --profile development --platform ios
```

1. 빌드 중 Apple ID 로그인을 물어보면 로그인하세요. 인증서는 Expo가 자동으로 만들어요.
2. 빌드가 끝나면(15~30분) 나오는 QR을 아이폰으로 찍어 설치해요.
3. 아이폰 **설정 → 개인정보 보호 및 보안 → 개발자 모드**를 켜고 재시작해요.
4. PC에서 `npx expo start`를 실행한 뒤, 아이폰의 ShiftMap 앱에서 PC 서버에 연결해요.
   - PC와 아이폰이 같은 Wi-Fi에 있어야 해요. 안 되면 `npx expo start --tunnel`을 쓰세요.
5. 코드를 고치면 앱에 바로 반영돼요. 네이티브 설정(app.config.ts, 패키지 추가)을 바꿨을 때만 다시 빌드하면 돼요.

클라우드 빌드에서 쓰는 Supabase 공개 값은 `eas.json`의 `env`에 들어 있어요. `.env`는 업로드되지 않아요. RevenueCat 키가 생기면 `eas.json`의 `env`에도 같이 추가하세요.

## 5-1. 앱 실행 (공통)

```bash
cp .env.example .env                       # 값 채우기
npx eas-cli@latest login
npx eas-cli@latest build --profile development --platform ios   # 또는 android (Mac 없어도 클라우드에서 빌드)
npx expo start                             # 설치한 개발용 앱에서 열기
```

- **안드로이드 지도:** Google Maps API 키(`GOOGLE_MAPS_ANDROID_API_KEY`)가 있어야 보여요. iOS는 Apple 지도라 키가 필요 없어요.
- **결제 테스트:** iOS는 Sandbox 테스터 계정, Android는 라이선스 테스터로 해요.

## 6. 출시

```bash
npx eas-cli@latest build --profile production --platform all
npx eas-cli@latest submit --platform ios
npx eas-cli@latest submit --platform android
```

### 심사 체크리스트
- [ ] 심사용 **데모 계정 2개**(구직자, 고용주)와 비밀번호를 심사 메모에 적기. 고용주 계정에는 공고가 1개 이상 있어야 해요.
- [ ] 개인정보처리방침 URL (`EXPO_PUBLIC_PRIVACY_URL`, App Store Connect에도 입력)
- [ ] 이용약관 링크 (기본값은 Apple 표준 EULA)
- [ ] 앱 안에서 계정 삭제 가능 → **내 정보 → 계정 삭제** (구현됨)
- [ ] 구독 화면에 가격, 기간, 자동 갱신 안내, 구매 복원 버튼 → 구현됨
- [ ] 소셜 로그인과 함께 Apple 로그인 제공 → 구현됨
- [ ] App Privacy 설문: 이메일, 이름, 전화번호, 대략적 위치, 구매 내역 수집으로 답변
- [ ] **샘플 공고 18개 삭제** (출시 전): `delete from public.jobs where employer_id is null;`

---

## 7. 웹 → 앱 화면 대응

| 웹 (Lovable) | 앱 |
|---|---|
| `/` 랜딩 | 홈 탭 |
| `/jobs` 목록+지도 | 일자리 탭 (목록/지도 전환, **실제 지도와 실제 거리**) |
| `/jobs/:id`, `/apply` | 공고 상세, 지원서 (프로필 정보 자동 입력) |
| `/visa-extension-jobs` | 비자 연장 잡 |
| `/auth`, `/reset-password` | 로그인 (카카오 추가), 비밀번호 재설정 |
| `/my-applications`, `/profile`, `/messages` | 지원 내역 탭, 내 프로필, 메시지 탭 (준비 중 안내, 웹과 동일) |
| `/employer`, `/employer/new`, `/employer/business` | 내 공고 탭 (**마감/다시 열기 추가**), 구인 등록 (주소로 좌표 자동 변환), 사업장 프로필 |
| `/employer/applicants` | 지원자 탭 (**상태 변경 추가**, Free는 5명까지 보기) |
| `/employer/shifts`, `/employer/staff` | 근무표 탭 (자동 생성, 인사이트, 대체 인력), 직원 관리 |
| `/my-schedule`, `/my-availability` | 내 근무표, 근무 가능 시간 (데모) |
| `/pricing`, `/checkout`, `/employer/billing` | 요금제 화면 (인앱결제) |
| `/admin` | 공고 검토 (관리자 전용) |

## 8. 남은 일과 의도적으로 뺀 것

- **웹사이트의 DB:** 지금 웹은 Lovable Cloud DB를 쓰고 있어요. 웹도 계속 운영하려면 Lovable 코드를 GitHub로 내보내 새 Supabase에 연결해야 데이터가 하나로 합쳐져요.
- **Lovable 데이터:** 공고 18개는 마이그레이션 샘플과 같아서 따로 옮길 필요 없어요. 가입자 7명이 실사용자라면 auth 데이터째 옮겨야 하고, 테스트 계정이면 새로 가입하면 돼요.
- **근무표·직원:** 웹과 똑같이 **기기에만 저장되는 데모**예요. 서버 저장은 Lovable 로드맵 Phase 4에 해당해요.
- **메시지, AI 이력서·면접 기능:** 웹에서도 아직 없는 기능이라 앱도 안내만 표시해요. Plus 구독자에게는 "곧 열려요"라고 보여줘요.
- **단건 부스트(Featured, Urgent 등):** 웹에서도 결제가 연결되지 않은 상태라 앱에서는 뺐어요. 넣으려면 소모성 인앱상품으로 추가해야 해요.
- **언어:** 웹의 6개 언어 선택(번역은 일부 단어뿐) 대신, 앱은 **한국어·영어 전체 번역**만 넣었어요.
- **공고 신고:** 지금은 `EXPO_PUBLIC_SUPPORT_EMAIL`로 메일을 보내는 방식이에요.
