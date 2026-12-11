-- GetMeBail database (MySQL / MariaDB, works with XAMPP).
-- Import in phpMyAdmin (http://localhost/phpmyadmin -> Import) or run:
--   C:\xampp\mysql\bin\mysql -u root < schema.sql
-- Running it again drops and recreates everything, including sample data.

DROP DATABASE IF EXISTS getmebail;
CREATE DATABASE getmebail CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE getmebail;

-- People who need a lawyer.
CREATE TABLE clients (
  id            INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name          VARCHAR(120) NOT NULL,
  phone         VARCHAR(20)  NULL UNIQUE,
  email         VARCHAR(160) NULL,
  google_sub    VARCHAR(64)  NULL UNIQUE,
  city          VARCHAR(80)  NULL,
  status        ENUM('active','suspended') NOT NULL DEFAULT 'active',
  created_at    TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Lawyers listed on the platform.
-- service_charge_pct = the aggregator service charge the lawyer shares (5% minimum).
-- A higher service charge ranks the lawyer higher in search.
CREATE TABLE lawyers (
  id                  VARCHAR(64)  PRIMARY KEY,
  name                VARCHAR(120) NOT NULL,
  phone               VARCHAR(20)  NULL UNIQUE,
  email               VARCHAR(160) NULL,
  google_sub          VARCHAR(64)  NULL UNIQUE,
  title               VARCHAR(120) NOT NULL,
  city                VARCHAR(80)  NOT NULL,
  practice_areas      JSON         NOT NULL,
  experience_years    SMALLINT UNSIGNED NOT NULL DEFAULT 0,
  rating              DECIMAL(2,1) NOT NULL DEFAULT 0,
  reviews             INT UNSIGNED NOT NULL DEFAULT 0,
  cases_handled       INT UNSIGNED NOT NULL DEFAULT 0,
  fee                 DECIMAL(10,2) NOT NULL,                -- default case fee
  area_fees           TEXT         NULL,                     -- JSON {"Family Law": 25000}; missing areas use fee
  service_charge_pct  DECIMAL(4,2) NOT NULL DEFAULT 5.00,
  languages           JSON         NOT NULL,
  bio                 TEXT         NULL,
  education           VARCHAR(200) NULL,
  bar_council_no      VARCHAR(60)  NULL,
  response_time       VARCHAR(40)  NULL,
  status              ENUM('pending','active','suspended') NOT NULL DEFAULT 'active',
  created_at          TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT chk_service_charge CHECK (service_charge_pct BETWEEN 5 AND 30),
  INDEX idx_lawyers_city (city)
);

-- A case booked by a client with one lawyer, for one fixed fee.
-- The fee split is frozen at booking time, so later changes to the
-- lawyer's service charge don't change old cases.
CREATE TABLE cases (
  id                     INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  case_no                VARCHAR(20)  NOT NULL UNIQUE,
  client_id              INT UNSIGNED NULL,
  lawyer_id              VARCHAR(64)  NOT NULL,
  title                  VARCHAR(200) NOT NULL,
  description            TEXT         NULL,
  fee                    DECIMAL(10,2) NOT NULL,
  service_charge_pct     DECIMAL(4,2)  NOT NULL,
  service_charge_amount  DECIMAL(10,2) NOT NULL,
  lawyer_payout          DECIMAL(10,2) NOT NULL,
  status                 ENUM('submitted','paid','lawyer_reviewing','in_progress','closed','cancelled') NOT NULL DEFAULT 'submitted',
  created_at             TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at             TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (client_id) REFERENCES clients(id),
  FOREIGN KEY (lawyer_id) REFERENCES lawyers(id),
  INDEX idx_cases_client (client_id),
  INDEX idx_cases_lawyer (lawyer_id)
);

-- Money in: what the client paid (Razorpay later).
CREATE TABLE payments (
  id                   INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  case_id              INT UNSIGNED NOT NULL,
  amount               DECIMAL(10,2) NOT NULL,
  provider             VARCHAR(20)  NOT NULL DEFAULT 'razorpay',
  provider_order_id    VARCHAR(64)  NULL,
  provider_payment_id  VARCHAR(64)  NULL,
  status               ENUM('created','paid','failed','refunded') NOT NULL DEFAULT 'created',
  created_at           TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (case_id) REFERENCES cases(id)
);

-- Money out: what the lawyer receives after the aggregator service charge.
CREATE TABLE payouts (
  id          INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  case_id     INT UNSIGNED NOT NULL,
  lawyer_id   VARCHAR(64)  NOT NULL,
  amount      DECIMAL(10,2) NOT NULL,
  status      ENUM('pending','paid') NOT NULL DEFAULT 'pending',
  paid_at     TIMESTAMP NULL,
  created_at  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (case_id) REFERENCES cases(id),
  FOREIGN KEY (lawyer_id) REFERENCES lawyers(id)
);

-- One-time sign-in codes sent to clients' mobiles (only a hash is stored).
CREATE TABLE otp_codes (
  id          INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  phone       VARCHAR(20) NOT NULL,
  code_hash   CHAR(64)    NOT NULL,
  expires_at  DATETIME    NOT NULL,
  attempts    TINYINT UNSIGNED NOT NULL DEFAULT 0,
  used        TINYINT(1)  NOT NULL DEFAULT 0,
  created_at  TIMESTAMP   NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_otp_phone (phone, created_at)
);

-- Mobile app sign-in sessions for clients and lawyers (only a hash of the token is stored).
CREATE TABLE app_sessions (
  id          INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  role        ENUM('client','lawyer') NOT NULL,
  user_ref    VARCHAR(64)  NOT NULL,
  token_hash  CHAR(64)     NOT NULL UNIQUE,
  expires_at  DATETIME     NOT NULL,
  created_at  TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_sessions_user (role, user_ref)
);

-- Sample lawyers (same as the website).
INSERT INTO lawyers (id, name, title, city, practice_areas, experience_years, rating, reviews, cases_handled, fee, service_charge_pct, languages, bio, education, response_time) VALUES
  ('aarav-mehta', 'Aarav Mehta', 'Senior Advocate', 'Mumbai', '["Corporate","Tax"]', 18, 4.9, 212, 640, 45000, 22, '["English","Hindi","Marathi"]', 'Advises founders and mid-size companies on incorporation, shareholder disputes, mergers and tax structuring. Known for clear, practical advice and fast turnaround.', 'LL.M., National Law School of India University', 'within 2 hours'),
  ('neha-kapoor', 'Neha Kapoor', 'Advocate', 'Delhi', '["Family Law","Civil Litigation"]', 11, 4.8, 168, 410, 25000, 17, '["English","Hindi","Punjabi"]', 'Handles divorce, custody, maintenance and domestic disputes with care and discretion. Prefers mediated settlements where possible, litigates firmly when needed.', 'LL.B., Faculty of Law, University of Delhi', 'within 4 hours'),
  ('rohan-iyer', 'Rohan Iyer', 'Criminal Lawyer', 'Bengaluru', '["Criminal Defense"]', 14, 4.7, 133, 380, 35000, 12, '["English","Kannada","Tamil"]', 'Bail applications, trial defense and appeals. Former public prosecutor with deep courtroom experience at sessions and high court level.', 'LL.B., Bangalore University', 'within 3 hours'),
  ('sara-khan', 'Sara Khan', 'IP Counsel', 'Hyderabad', '["Intellectual Property","Corporate"]', 9, 4.9, 97, 260, 30000, 20, '["English","Hindi","Urdu","Telugu"]', 'Trademark registration, copyright, licensing and infringement notices for startups, creators and product companies.', 'LL.M. (IP), NALSAR University of Law', 'within 1 hour'),
  ('vikram-singh', 'Vikram Singh', 'Property Lawyer', 'Jaipur', '["Property & Real Estate","Civil Litigation"]', 21, 4.6, 245, 820, 20000, 8, '["English","Hindi","Rajasthani"]', 'Title verification, sale deeds, tenancy disputes and partition suits. Two decades of property work across Rajasthan.', 'LL.B., University of Rajasthan', 'within 6 hours'),
  ('ananya-rao', 'Ananya Rao', 'Employment Lawyer', 'Chennai', '["Employment","Consumer Rights"]', 7, 4.8, 84, 190, 15000, 15, '["English","Tamil","Telugu"]', 'Wrongful termination, unpaid dues, workplace harassment complaints and employment contract reviews for employees and employers.', 'LL.B., Tamil Nadu Dr. Ambedkar Law University', 'within 2 hours'),
  ('kabir-desai', 'Kabir Desai', 'Tax Consultant & Advocate', 'Ahmedabad', '["Tax","Corporate"]', 16, 4.5, 121, 450, 28000, 6, '["English","Gujarati","Hindi"]', 'Income tax notices, GST disputes, assessments and appeals before tribunals for individuals and businesses.', 'LL.B., Gujarat University; Chartered Accountant', 'within 8 hours'),
  ('meera-nair', 'Meera Nair', 'Immigration Lawyer', 'Kochi', '["Immigration","Family Law"]', 12, 4.7, 102, 300, 22000, 10, '["English","Malayalam","Hindi"]', 'Visas, OCI, NRI property and family matters, and document attestation for clients moving abroad or returning home.', 'LL.B., Government Law College, Ernakulam', 'within 5 hours'),
  ('arjun-bose', 'Arjun Bose', 'Litigation Partner', 'Kolkata', '["Civil Litigation","Property & Real Estate"]', 19, 4.6, 150, 560, 32000, 5, '["English","Bengali","Hindi"]', 'Commercial suits, recovery claims, injunctions and contract disputes before civil courts and the Calcutta High Court.', 'LL.M., University of Calcutta', 'within 12 hours'),
  ('priya-sharma', 'Priya Sharma', 'Consumer Rights Advocate', 'Pune', '["Consumer Rights","Civil Litigation"]', 6, 4.9, 76, 170, 12000, 25, '["English","Hindi","Marathi"]', 'Consumer forum complaints against builders, banks, insurers and e-commerce sellers. Straightforward fixed-fee representation.', 'LL.B., ILS Law College, Pune', 'within 1 hour'),
  ('farhan-ali', 'Farhan Ali', 'Criminal & Cyber Law', 'Lucknow', '["Criminal Defense","Intellectual Property"]', 10, 4.4, 69, 220, 18000, 9, '["English","Hindi","Urdu"]', 'Cyber fraud, online defamation, cheque bounce and criminal complaints. Practical guidance from FIR to trial.', 'LL.B., Lucknow University', 'within 6 hours'),
  ('isha-gupta', 'Isha Gupta', 'Family & Employment Lawyer', 'Delhi', '["Family Law","Employment"]', 5, 4.6, 41, 95, 10000, 14, '["English","Hindi"]', 'Affordable help with separation agreements, maintenance claims and workplace disputes for first-time clients.', 'LL.B., Symbiosis Law School', 'within 3 hours');

-- Case requests from clients: area of law, city and court. The team calls the client to consult them.
CREATE TABLE IF NOT EXISTS enquiries (
  id            INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  client_id     INT UNSIGNED NOT NULL,
  practice_area VARCHAR(80)  NOT NULL,
  city          VARCHAR(80)  NOT NULL,
  court         VARCHAR(80)  NOT NULL,
  court_name    VARCHAR(160) NULL,
  details       TEXT         NULL,
  call_time     ENUM('morning','afternoon','evening') NULL,
  fee           INT UNSIGNED NOT NULL DEFAULT 0,            -- consultation fee at the time of the request
  payment_status ENUM('unpaid','paid') NOT NULL DEFAULT 'unpaid',
  paid_at       DATETIME NULL,
  budget        INT UNSIGNED NULL,                          -- client's budget, entered by the admin after the call
  budget_range  INT UNSIGNED NULL,                          -- ± allowed around the budget
  lawyer_id     VARCHAR(64)  NULL,                          -- lawyer assigned by the admin
  assigned_at   DATETIME NULL,
  aggregator_fee INT UNSIGNED NULL,                         -- 1x: lawyer's case fee x their aggregator service charge %, frozen at assignment
  handling      ENUM('getmebail','personal') NULL,          -- client's choice: GetMeBail handles the case (2x) or personally (1x)
  aggregator_paid INT UNSIGNED NULL,                        -- what the client paid (1x or 2x)
  aggregator_payment_status ENUM('unpaid','paid') NOT NULL DEFAULT 'unpaid',
  aggregator_paid_at DATETIME NULL,
  status        ENUM('new','contacted','lawyer_assigned','closed') NOT NULL DEFAULT 'new',
  created_at    TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_enquiries_client (client_id),
  INDEX idx_enquiries_status (status, created_at)
);

-- Settings the admin can change in the admin panel.
CREATE TABLE IF NOT EXISTS settings (
  name        VARCHAR(64)  PRIMARY KEY,
  value       VARCHAR(255) NOT NULL,
  updated_at  TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);
INSERT IGNORE INTO settings (name, value) VALUES ('consultation_fee', '499');

-- The lawyer a client unlocked for a case request (after paying the aggregator fee). Only these can be reviewed.
CREATE TABLE IF NOT EXISTS enquiry_lawyers (
  enquiry_id  INT UNSIGNED NOT NULL,
  lawyer_id   VARCHAR(64)  NOT NULL,
  shown_at    TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (enquiry_id, lawyer_id),
  KEY idx_enquiry_lawyers_lawyer (lawyer_id)
);

-- Client reviews: 1 to 5 stars per lawyer per request. lawyers.rating and lawyers.reviews are calculated from the visible ones.
CREATE TABLE IF NOT EXISTS reviews (
  id          INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  enquiry_id  INT UNSIGNED NOT NULL,
  client_id   INT UNSIGNED NOT NULL,
  lawyer_id   VARCHAR(64)  NOT NULL,
  stars       TINYINT UNSIGNED NOT NULL,
  comment     TEXT NULL,
  status      ENUM('visible','hidden') NOT NULL DEFAULT 'visible',
  created_at  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at  TIMESTAMP NULL,
  UNIQUE KEY uniq_review (enquiry_id, lawyer_id),
  KEY idx_reviews_lawyer (lawyer_id, status),
  CONSTRAINT chk_review_stars CHECK (stars BETWEEN 1 AND 5)
);

-- ---------- Case flow after the aggregator fee is paid (see lib/caseflow) ----------
CREATE TABLE IF NOT EXISTS case_flows (
  enquiry_id      INT UNSIGNED PRIMARY KEY,
  lawyer_id       VARCHAR(64)  NOT NULL,
  client_id       INT UNSIGNED NOT NULL,
  mode            ENUM('getmebail','direct') NOT NULL,
  stage           ENUM('vakalatnama','application','dates','hearing','closed') NOT NULL DEFAULT 'vakalatnama',
  vk_status       ENUM('not_sent','sent','signed','failed') NOT NULL DEFAULT 'not_sent',
  vk_details      TEXT NULL,
  vk_file_id      INT UNSIGNED NULL,
  vk_signed_file_id INT UNSIGNED NULL,
  vk_provider     VARCHAR(30)  NULL,
  vk_provider_ref VARCHAR(120) NULL,
  vk_sign_url     VARCHAR(500) NULL,
  vk_signer_name  VARCHAR(160) NULL,
  vk_sent_at      DATETIME NULL,
  vk_signed_at    DATETIME NULL,
  filing_date     VARCHAR(10)  NULL,
  case_fee        INT UNSIGNED NULL,
  lawyer_payout   INT UNSIGNED NULL,
  escrow_status   ENUM('none','due','held','release_due','released','refunded') NOT NULL DEFAULT 'none',
  escrow_paid_at  DATETIME NULL,
  escrow_released_at DATETIME NULL,
  outcome         ENUM('granted','rejected') NULL,
  closed_at       DATETIME NULL,
  alert_dismissed_at DATETIME NULL,
  alert_dismiss_reason VARCHAR(300) NULL,
  created_at      TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at      TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  KEY idx_flows_lawyer (lawyer_id, stage),
  KEY idx_flows_client (client_id)
);

CREATE TABLE IF NOT EXISTS case_files (
  id          INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  enquiry_id  INT UNSIGNED NOT NULL,
  kind        ENUM('vakalatnama','vakalatnama_signed','application') NOT NULL,
  name        VARCHAR(200) NOT NULL,
  mime        VARCHAR(120) NOT NULL,
  size        INT UNSIGNED NOT NULL,
  path        VARCHAR(300) NOT NULL,
  created_at  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_case_files (enquiry_id)
);

CREATE TABLE IF NOT EXISTS case_drafts (
  id          INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  enquiry_id  INT UNSIGNED NOT NULL,
  version     SMALLINT UNSIGNED NOT NULL,
  file_id     INT UNSIGNED NOT NULL,
  note        VARCHAR(1000) NULL,
  status      ENUM('pending','changes_requested','approved') NOT NULL DEFAULT 'pending',
  client_comment VARCHAR(2000) NULL,
  reviewed_at DATETIME NULL,
  created_at  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_case_drafts (enquiry_id, version)
);

CREATE TABLE IF NOT EXISTS case_dates (
  id          INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  enquiry_id  INT UNSIGNED NOT NULL,
  kind        ENUM('filing','hearing') NOT NULL,
  date        VARCHAR(10) NOT NULL,
  time        VARCHAR(5)  NULL,
  status      ENUM('scheduled','done','not_done','replaced') NOT NULL DEFAULT 'scheduled',
  outcome     ENUM('granted','rejected','next_date') NULL,
  reason      VARCHAR(40) NULL,
  reason_text VARCHAR(500) NULL,
  updated_at  DATETIME NULL,
  remind_before_sent TINYINT(1) NOT NULL DEFAULT 0,
  remind_day_sent    TINYINT(1) NOT NULL DEFAULT 0,
  created_at  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_case_dates (enquiry_id),
  KEY idx_case_dates_date (status, date)
);

CREATE TABLE IF NOT EXISTS case_events (
  id          INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  enquiry_id  INT UNSIGNED NOT NULL,
  actor       ENUM('client','lawyer','admin','system') NOT NULL,
  text        VARCHAR(500) NOT NULL,
  created_at  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_case_events (enquiry_id, created_at)
);

CREATE TABLE IF NOT EXISTS lawyer_case_results (
  enquiry_id  INT UNSIGNED PRIMARY KEY,
  lawyer_id   VARCHAR(64) NOT NULL,
  result      ENUM('win','loss') NOT NULL,
  mode        ENUM('getmebail','direct') NOT NULL,
  created_at  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_results_lawyer (lawyer_id)
);

CREATE TABLE IF NOT EXISTS notifications (
  id          INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  role        ENUM('client','lawyer') NOT NULL,
  user_ref    VARCHAR(64)  NOT NULL,
  enquiry_id  INT UNSIGNED NULL,
  title       VARCHAR(160) NOT NULL,
  body        VARCHAR(500) NOT NULL,
  read_at     DATETIME NULL,
  created_at  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_notifications_user (role, user_ref, created_at)
);

CREATE TABLE IF NOT EXISTS push_tokens (
  token       VARCHAR(200) PRIMARY KEY,
  role        ENUM('client','lawyer') NOT NULL,
  user_ref    VARCHAR(64)  NOT NULL,
  updated_at  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  KEY idx_push_user (role, user_ref)
);

ALTER TABLE lawyers ADD COLUMN calendar_token CHAR(32) NULL;
