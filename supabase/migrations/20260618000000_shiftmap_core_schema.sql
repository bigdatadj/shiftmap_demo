-- Copied unchanged from the Lovable project (drizzle/migrations/0000_shiftmap_core_schema.sql)

-- Roles ---------------------------------------------------------------
CREATE TYPE public.app_role AS ENUM ('seeker', 'employer', 'admin');

CREATE TABLE public.user_roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  role public.app_role NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, role)
);

GRANT SELECT, INSERT ON public.user_roles TO authenticated;
GRANT ALL ON public.user_roles TO service_role;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role public.app_role)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = _role
  )
$$;

CREATE POLICY "own roles readable" ON public.user_roles
  FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "admins read all roles" ON public.user_roles
  FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "claim own non admin role" ON public.user_roles
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id AND role <> 'admin');

-- Jobs ----------------------------------------------------------------
CREATE TABLE public.jobs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  employer_id uuid,
  title text NOT NULL,
  business text NOT NULL,
  category text NOT NULL DEFAULT 'Other',
  employment_type text NOT NULL DEFAULT 'Casual',
  shift_times text[] NOT NULL DEFAULT ARRAY['Morning']::text[],
  pay_min numeric NOT NULL DEFAULT 26,
  pay_max numeric NOT NULL DEFAULT 30,
  suburb text NOT NULL,
  state text NOT NULL,
  postcode text NOT NULL DEFAULT '',
  address text NOT NULL DEFAULT '',
  latitude double precision NOT NULL DEFAULT 0,
  longitude double precision NOT NULL DEFAULT 0,
  map_x double precision NOT NULL DEFAULT 50,
  map_y double precision NOT NULL DEFAULT 50,
  schedule text NOT NULL DEFAULT 'Flexible shifts',
  description text NOT NULL DEFAULT '',
  requirements text[] NOT NULL DEFAULT ARRAY['Australian work rights']::text[],
  benefits text[] NOT NULL DEFAULT ARRAY['Penalty rates']::text[],
  tags text[] NOT NULL DEFAULT ARRAY[]::text[],
  visa_friendly boolean NOT NULL DEFAULT true,
  no_experience boolean NOT NULL DEFAULT false,
  hiring_today boolean NOT NULL DEFAULT false,
  weekend_available boolean NOT NULL DEFAULT false,
  urgent boolean NOT NULL DEFAULT false,
  verified_business boolean NOT NULL DEFAULT false,
  abn_provided boolean NOT NULL DEFAULT false,
  fast_response boolean NOT NULL DEFAULT false,
  visa_extension_possible boolean NOT NULL DEFAULT false,
  specified_work_type text,
  regional_area boolean NOT NULL DEFAULT false,
  accommodation_available boolean NOT NULL DEFAULT false,
  transport_available boolean NOT NULL DEFAULT false,
  days_possible_88 boolean NOT NULL DEFAULT false,
  months_possible_6 boolean NOT NULL DEFAULT false,
  source_note text,
  status text NOT NULL DEFAULT 'Pending',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX jobs_status_idx ON public.jobs (status);
CREATE INDEX jobs_employer_idx ON public.jobs (employer_id);

GRANT SELECT ON public.jobs TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.jobs TO authenticated;
GRANT ALL ON public.jobs TO service_role;
ALTER TABLE public.jobs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "active jobs public" ON public.jobs
  FOR SELECT TO anon, authenticated USING (status = 'Active');
CREATE POLICY "employers read own jobs" ON public.jobs
  FOR SELECT TO authenticated USING (auth.uid() = employer_id);
CREATE POLICY "admins read all jobs" ON public.jobs
  FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "employers create own jobs" ON public.jobs
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = employer_id);
CREATE POLICY "employers update own jobs" ON public.jobs
  FOR UPDATE TO authenticated USING (auth.uid() = employer_id) WITH CHECK (auth.uid() = employer_id);
CREATE POLICY "admins update all jobs" ON public.jobs
  FOR UPDATE TO authenticated USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (true);
CREATE POLICY "employers delete own jobs" ON public.jobs
  FOR DELETE TO authenticated USING (auth.uid() = employer_id);

-- Applications --------------------------------------------------------
CREATE TABLE public.applications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  job_id uuid NOT NULL REFERENCES public.jobs(id) ON DELETE CASCADE,
  applicant_id uuid NOT NULL,
  full_name text NOT NULL,
  email text NOT NULL,
  phone text NOT NULL DEFAULT '',
  work_rights text NOT NULL DEFAULT '',
  availability text NOT NULL DEFAULT '',
  message text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'Submitted',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX applications_job_idx ON public.applications (job_id);
CREATE INDEX applications_applicant_idx ON public.applications (applicant_id);

GRANT SELECT, INSERT, UPDATE ON public.applications TO authenticated;
GRANT ALL ON public.applications TO service_role;
ALTER TABLE public.applications ENABLE ROW LEVEL SECURITY;

CREATE POLICY "applicants read own applications" ON public.applications
  FOR SELECT TO authenticated USING (auth.uid() = applicant_id);
CREATE POLICY "employers read applications for their jobs" ON public.applications
  FOR SELECT TO authenticated USING (
    EXISTS (SELECT 1 FROM public.jobs j WHERE j.id = job_id AND j.employer_id = auth.uid())
  );
CREATE POLICY "admins read all applications" ON public.applications
  FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "applicants create own applications" ON public.applications
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = applicant_id);
CREATE POLICY "employers update applications for their jobs" ON public.applications
  FOR UPDATE TO authenticated USING (
    EXISTS (SELECT 1 FROM public.jobs j WHERE j.id = job_id AND j.employer_id = auth.uid())
  ) WITH CHECK (true);

-- Demo listings so the map is populated ------------------------------
-- NOTE: sample data. Remove before public launch (Lovable roadmap "Phase 8").
INSERT INTO public.jobs (title, business, category, suburb, state, postcode, latitude, longitude, map_x, map_y, pay_min, pay_max, status, shift_times, hiring_today, weekend_available, no_experience, verified_business, abn_provided, fast_response, visa_extension_possible, regional_area, accommodation_available, specified_work_type, description, tags)
VALUES
('Barista','Harbour Lane Cafe','Cafes','Surry Hills','NSW','2010',-33.886,151.211,78,55,30,34,'Active',ARRAY['Morning','Weekend'],true,true,false,true,true,true,false,false,false,NULL,'Busy inner-city cafe looking for an experienced barista for morning and weekend shifts.',ARRAY['Tips','Free coffee']),
('All-rounder','Bondi Brew Bar','Cafes','Bondi','NSW','2026',-33.890,151.270,80,56,28,32,'Active',ARRAY['Morning'],false,false,true,true,true,false,false,false,false,NULL,'Beachside cafe all-rounder. No experience needed, full training given.',ARRAY['Beach location']),
('Wait Staff','Koala Kitchen','Restaurants','Newtown','NSW','2042',-33.897,151.179,77,56,29,33,'Active',ARRAY['Evening','Weekend'],false,true,false,true,true,false,false,false,false,NULL,'Evening and weekend wait staff for a busy neighbourhood restaurant.',ARRAY['Staff meals']),
('Kitchen Hand','Opera House Bistro','Kitchen Hand','Sydney CBD','NSW','2000',-33.866,151.210,78,54,27,30,'Active',ARRAY['Evening'],false,false,true,true,true,false,false,false,false,NULL,'Kitchen hand for a high-volume CBD bistro. Great first hospitality job.',ARRAY['Training provided']),
('Warehouse Picker','Westline Logistics','Warehouse','Eastern Creek','NSW','2766',-33.790,150.860,72,53,32,36,'Active',ARRAY['Overnight'],true,false,true,true,true,false,false,false,false,NULL,'Overnight picking and packing shifts with penalty rates.',ARRAY['Night rates']),
('Event Staff','CitySpark Events','Events','Moore Park','NSW','2021',-33.893,151.220,79,56,32,38,'Active',ARRAY['Evening','Weekend'],true,true,true,true,true,true,false,false,false,NULL,'Casual event crew for stadium and festival events.',ARRAY['Flexible']),
('Barista','Bourke Street Brews','Cafes','Melbourne CBD','VIC','3000',-37.814,144.963,56,78,30,34,'Active',ARRAY['Morning'],true,false,false,true,true,false,false,false,false,NULL,'Specialty coffee bar in the CBD needs a confident barista.',ARRAY['Specialty coffee']),
('Retail Cashier','St Kilda Marketplace','Retail','St Kilda','VIC','3182',-37.867,144.978,56,79,26,29,'Active',ARRAY['Weekend'],false,true,true,true,true,false,false,false,false,NULL,'Weekend cashier shifts at a busy marketplace.',ARRAY['Weekend work']),
('Forklift Assistant','Westgate Fulfilment','Warehouse','Laverton','VIC','3028',-37.860,144.770,54,79,33,38,'Active',ARRAY['Overnight'],true,false,false,true,true,false,false,false,false,NULL,'Warehouse assistant supporting forklift operators on night shift.',ARRAY['Night rates']),
('Aged Care Support','Sunrise Care Homes','Aged Care','Geelong','VIC','3220',-38.149,144.360,53,80,32,36,'Active',ARRAY['Morning'],false,false,false,true,true,false,false,true,false,NULL,'Support worker shifts in a regional aged care home.',ARRAY['Regional']),
('Barista','Riverbend Coffee','Cafes','South Brisbane','QLD','4101',-27.475,153.018,76,30,29,32,'Active',ARRAY['Morning'],true,false,false,true,true,false,false,false,false,NULL,'Riverside cafe seeking a barista for weekday mornings.',ARRAY['River views']),
('Resort Crew','Coral Coast Resort','Resort','Surfers Paradise','QLD','4217',-28.000,153.430,78,33,30,34,'Active',ARRAY['Morning','Weekend'],false,true,true,true,true,false,true,true,true,'Tourism and hospitality (regional)','Resort crew role with on-site accommodation. Counts toward visa extension work.',ARRAY['Accommodation','Visa extension']),
('Reef Hospitality','Cairns Reef Lodge','Hotel','Cairns','QLD','4870',-16.920,145.770,70,14,30,33,'Active',ARRAY['Morning','Evening'],false,false,true,true,true,false,true,true,true,'Tourism and hospitality (regional)','Hospitality crew at a reef lodge in far north Queensland.',ARRAY['Accommodation','Visa extension']),
('Fruit Picker','Sunraysia Orchards','Farm Work','Mildura','VIC','3500',-34.185,142.160,50,72,28,34,'Active',ARRAY['Morning'],true,false,true,false,true,false,true,true,true,'Plant and animal cultivation','Seasonal fruit picking with piece rates and on-farm accommodation.',ARRAY['Seasonal','Visa extension']),
('Packing Shed Hand','Riverland Produce','Packing Shed','Renmark','SA','5341',-34.174,140.745,46,72,29,33,'Active',ARRAY['Morning','Afternoon'],false,false,true,false,true,false,true,true,true,'Plant and animal cultivation','Packing shed work sorting and packing citrus.',ARRAY['Visa extension']),
('Housekeeper','Swan River Hotel','Housekeeping','Perth','WA','6000',-31.953,115.857,14,45,29,32,'Active',ARRAY['Morning'],false,false,true,true,true,false,false,false,false,NULL,'Hotel housekeeping shifts in central Perth.',ARRAY['Training provided']),
('Bartender','Salamanca Tap Room','Bars','Hobart','TAS','7000',-42.883,147.331,60,95,30,34,'Active',ARRAY['Evening','Weekend'],false,true,false,true,true,false,false,true,false,NULL,'Evening bartender in Hobart''s waterfront precinct.',ARRAY['Regional']),
('Tour Guide','Top End Tours','Tourism','Darwin','NT','0800',-12.463,130.845,40,8,31,36,'Active',ARRAY['Morning'],true,false,true,false,true,false,true,true,true,'Tourism and hospitality (regional)','Guide day tours around Darwin and Litchfield. Visa extension eligible.',ARRAY['Visa extension','Regional']);
