-- ============================================================================
-- ANNASETU PLATFORM - POSTGRESQL & POSTGIS SCHEMA DEFINITION
-- ============================================================================

-- Enable PostGIS extension for high-performance spatial GIS operations
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "postgis";

-- 1. USERS TABLE
CREATE TABLE IF NOT EXISTS users (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    email VARCHAR(255) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    role VARCHAR(50) NOT NULL CHECK (role IN ('donor', 'ngo', 'volunteer', 'admin')),
    name VARCHAR(255) NOT NULL,
    phone VARCHAR(50) NOT NULL,
    status VARCHAR(50) NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'pending', 'suspended')),
    avatar_url TEXT,
    preferred_language VARCHAR(10) NOT NULL DEFAULT 'en' CHECK (preferred_language IN ('en', 'kn', 'hi')),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);
CREATE INDEX IF NOT EXISTS idx_users_role ON users(role);

-- 2. FOOD CATEGORIES
CREATE TABLE IF NOT EXISTS food_categories (
    id VARCHAR(50) PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    description TEXT,
    standard_shelf_life_hours INT DEFAULT 6,
    requires_refrigeration BOOLEAN DEFAULT FALSE
);

-- 3. DONOR PROFILES
CREATE TABLE IF NOT EXISTS donor_profiles (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    organization_name VARCHAR(255) NOT NULL,
    donor_type VARCHAR(50) NOT NULL CHECK (donor_type IN ('restaurant', 'hotel', 'bakery', 'event_organizer', 'individual', 'corporate')),
    address TEXT NOT NULL,
    city VARCHAR(100) NOT NULL,
    district VARCHAR(100) NOT NULL DEFAULT 'Bagalkote',
    state VARCHAR(100) NOT NULL DEFAULT 'Karnataka',
    postal_code VARCHAR(20) NOT NULL,
    latitude DOUBLE PRECISION NOT NULL,
    longitude DOUBLE PRECISION NOT NULL,
    geom GEOMETRY(Point, 4326),
    contact_person VARCHAR(255) NOT NULL,
    contact_phone VARCHAR(50) NOT NULL,
    fssai_license VARCHAR(100),
    total_donations INT DEFAULT 0,
    total_meals_donated INT DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_donor_user_id ON donor_profiles(user_id);
CREATE INDEX IF NOT EXISTS idx_donor_geom ON donor_profiles USING GIST(geom);

-- 4. NGO PROFILES
CREATE TABLE IF NOT EXISTS ngo_profiles (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    ngo_name VARCHAR(255) NOT NULL,
    registration_number VARCHAR(100) NOT NULL,
    contact_person VARCHAR(255) NOT NULL,
    contact_phone VARCHAR(50) NOT NULL,
    email VARCHAR(255) NOT NULL,
    address TEXT NOT NULL,
    city VARCHAR(100) NOT NULL,
    district VARCHAR(100) NOT NULL DEFAULT 'Bagalkote',
    state VARCHAR(100) NOT NULL DEFAULT 'Karnataka',
    postal_code VARCHAR(20) NOT NULL,
    latitude DOUBLE PRECISION NOT NULL,
    longitude DOUBLE PRECISION NOT NULL,
    geom GEOMETRY(Point, 4326),
    service_area TEXT NOT NULL,
    storage_capacity_kg DOUBLE PRECISION NOT NULL DEFAULT 100,
    available_capacity_kg DOUBLE PRECISION NOT NULL DEFAULT 100,
    max_meals_capacity INT NOT NULL DEFAULT 300,
    has_cold_storage BOOLEAN DEFAULT FALSE,
    accepted_categories TEXT[] DEFAULT ARRAY['cooked_meals', 'bakery'],
    verification_status VARCHAR(50) NOT NULL DEFAULT 'verified' CHECK (verification_status IN ('verified', 'pending', 'rejected')),
    total_food_received_kg DOUBLE PRECISION DEFAULT 0,
    total_meals_distributed INT DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_ngo_user_id ON ngo_profiles(user_id);
CREATE INDEX IF NOT EXISTS idx_ngo_district ON ngo_profiles(district);
CREATE INDEX IF NOT EXISTS idx_ngo_geom ON ngo_profiles USING GIST(geom);

-- 5. VOLUNTEER PROFILES
CREATE TABLE IF NOT EXISTS volunteer_profiles (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    full_name VARCHAR(255) NOT NULL,
    phone VARCHAR(50) NOT NULL,
    vehicle_type VARCHAR(50) NOT NULL DEFAULT 'bike' CHECK (vehicle_type IN ('bike', 'scooter', 'car', 'van', 'walking')),
    availability_status VARCHAR(50) NOT NULL DEFAULT 'available' CHECK (availability_status IN ('available', 'busy', 'offline')),
    current_latitude DOUBLE PRECISION NOT NULL,
    current_longitude DOUBLE PRECISION NOT NULL,
    geom GEOMETRY(Point, 4326),
    city VARCHAR(100) NOT NULL,
    district VARCHAR(100) NOT NULL DEFAULT 'Bagalkote',
    total_deliveries_completed INT DEFAULT 0,
    rating DOUBLE PRECISION DEFAULT 5.0,
    emergency_contact VARCHAR(100),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_volunteer_user_id ON volunteer_profiles(user_id);
CREATE INDEX IF NOT EXISTS idx_volunteer_status ON volunteer_profiles(availability_status);
CREATE INDEX IF NOT EXISTS idx_volunteer_geom ON volunteer_profiles USING GIST(geom);

-- 6. DONATIONS TABLE
CREATE TABLE IF NOT EXISTS donations (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    donor_id UUID NOT NULL REFERENCES donor_profiles(id) ON DELETE CASCADE,
    food_name VARCHAR(255) NOT NULL,
    food_category VARCHAR(50) NOT NULL REFERENCES food_categories(id),
    quantity_kg DOUBLE PRECISION NOT NULL,
    meals_count INT NOT NULL,
    is_vegetarian BOOLEAN DEFAULT TRUE,
    preparation_time TIMESTAMP WITH TIME ZONE NOT NULL,
    expiry_time TIMESTAMP WITH TIME ZONE NOT NULL,
    pickup_deadline TIMESTAMP WITH TIME ZONE NOT NULL,
    pickup_address TEXT NOT NULL,
    pickup_latitude DOUBLE PRECISION NOT NULL,
    pickup_longitude DOUBLE PRECISION NOT NULL,
    geom GEOMETRY(Point, 4326),
    special_instructions TEXT,
    image_url TEXT,
    status VARCHAR(50) NOT NULL DEFAULT 'available' CHECK (status IN ('available', 'matched', 'accepted', 'in_transit', 'delivered', 'completed', 'cancelled')),
    accepted_by_ngo_id UUID REFERENCES ngo_profiles(id),
    assigned_volunteer_id UUID REFERENCES volunteer_profiles(id),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_donations_status ON donations(status);
CREATE INDEX IF NOT EXISTS idx_donations_donor ON donations(donor_id);
CREATE INDEX IF NOT EXISTS idx_donations_geom ON donations USING GIST(geom);

-- 7. DONATION REQUESTS & MATCHES
CREATE TABLE IF NOT EXISTS donation_requests (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    donation_id UUID NOT NULL REFERENCES donations(id) ON DELETE CASCADE,
    ngo_id UUID NOT NULL REFERENCES ngo_profiles(id) ON DELETE CASCADE,
    requested_quantity_kg DOUBLE PRECISION NOT NULL,
    match_score DOUBLE PRECISION NOT NULL,
    match_reasons JSONB DEFAULT '[]'::jsonb,
    status VARCHAR(50) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'rejected', 'expired')),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    responded_at TIMESTAMP WITH TIME ZONE
);

CREATE INDEX IF NOT EXISTS idx_requests_donation ON donation_requests(donation_id);
CREATE INDEX IF NOT EXISTS idx_requests_ngo ON donation_requests(ngo_id);

-- 8. VOLUNTEER TASKS
CREATE TABLE IF NOT EXISTS volunteer_tasks (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    donation_id UUID NOT NULL REFERENCES donations(id) ON DELETE CASCADE,
    ngo_id UUID NOT NULL REFERENCES ngo_profiles(id) ON DELETE CASCADE,
    volunteer_id UUID REFERENCES volunteer_profiles(id),
    status VARCHAR(50) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'heading_to_pickup', 'picked_up', 'heading_to_delivery', 'delivered', 'cancelled')),
    pickup_latitude DOUBLE PRECISION NOT NULL,
    pickup_longitude DOUBLE PRECISION NOT NULL,
    pickup_address TEXT NOT NULL,
    delivery_latitude DOUBLE PRECISION NOT NULL,
    delivery_longitude DOUBLE PRECISION NOT NULL,
    delivery_address TEXT NOT NULL,
    route_distance_km DOUBLE PRECISION NOT NULL DEFAULT 0,
    estimated_duration_mins INT NOT NULL DEFAULT 15,
    verification_code VARCHAR(20) NOT NULL,
    notes TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_tasks_volunteer ON volunteer_tasks(volunteer_id);
CREATE INDEX IF NOT EXISTS idx_tasks_status ON volunteer_tasks(status);

-- 9. PICKUP RECORDS
CREATE TABLE IF NOT EXISTS pickup_records (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    task_id UUID NOT NULL REFERENCES volunteer_tasks(id) ON DELETE CASCADE,
    donation_id UUID NOT NULL REFERENCES donations(id) ON DELETE CASCADE,
    volunteer_id UUID NOT NULL REFERENCES volunteer_profiles(id),
    donor_id UUID NOT NULL REFERENCES donor_profiles(id),
    pickup_time TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    food_condition_verified BOOLEAN DEFAULT TRUE,
    quantity_collected_kg DOUBLE PRECISION NOT NULL,
    donor_signature_or_code VARCHAR(50),
    notes TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 10. DELIVERY RECORDS
CREATE TABLE IF NOT EXISTS delivery_records (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    task_id UUID NOT NULL REFERENCES volunteer_tasks(id) ON DELETE CASCADE,
    donation_id UUID NOT NULL REFERENCES donations(id) ON DELETE CASCADE,
    volunteer_id UUID NOT NULL REFERENCES volunteer_profiles(id),
    ngo_id UUID NOT NULL REFERENCES ngo_profiles(id),
    delivery_time TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    recipient_signature_or_code VARCHAR(50),
    proof_image_url TEXT,
    meals_distributed_count INT NOT NULL,
    notes TEXT,
    rating DOUBLE PRECISION DEFAULT 5.0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 11. NOTIFICATIONS
CREATE TABLE IF NOT EXISTS notifications (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    title VARCHAR(255) NOT NULL,
    message TEXT NOT NULL,
    type VARCHAR(50) NOT NULL,
    link_url TEXT,
    is_read BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications(user_id);

-- 12. LOCATIONS (KARNATAKA FOCUS)
CREATE TABLE IF NOT EXISTS locations (
    id VARCHAR(50) PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    type VARCHAR(50) NOT NULL,
    district VARCHAR(100) NOT NULL,
    state VARCHAR(100) NOT NULL DEFAULT 'Karnataka',
    latitude DOUBLE PRECISION NOT NULL,
    longitude DOUBLE PRECISION NOT NULL,
    is_focus_area BOOLEAN DEFAULT FALSE
);

-- 13. REVIEWS & FEEDBACK
CREATE TABLE IF NOT EXISTS reviews (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    from_user_id UUID NOT NULL REFERENCES users(id),
    to_user_id UUID NOT NULL REFERENCES users(id),
    donation_id UUID REFERENCES donations(id),
    rating INT CHECK (rating >= 1 AND rating <= 5),
    comment TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 14. ADMIN AUDIT LOGS
CREATE TABLE IF NOT EXISTS admin_logs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    admin_id UUID NOT NULL REFERENCES users(id),
    action VARCHAR(255) NOT NULL,
    entity_type VARCHAR(100) NOT NULL,
    entity_id VARCHAR(100) NOT NULL,
    details TEXT,
    ip_address VARCHAR(50),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 15. FRESHCHECK AI: FOOD QUALITY & FRESHNESS ASSESSMENTS
CREATE TABLE IF NOT EXISTS food_quality_assessments (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    donation_id UUID REFERENCES donations(id) ON DELETE SET NULL,
    donor_id UUID NOT NULL REFERENCES users(id),
    donor_name VARCHAR(255),
    image_storage_path TEXT NOT NULL,
    image_url TEXT NOT NULL,
    detected_food_category VARCHAR(100) NOT NULL,
    is_food BOOLEAN DEFAULT TRUE,
    visual_assessment VARCHAR(100) NOT NULL CHECK (visual_assessment IN (
        'No Obvious Visible Warning Signs',
        'Possible Visible Spoilage Signs',
        'Uncertain – Manual Inspection Required'
    )),
    visible_observations TEXT[] DEFAULT ARRAY[]::TEXT[],
    ai_recommendation TEXT NOT NULL,
    confidence_label VARCHAR(50) NOT NULL CHECK (confidence_label IN ('High', 'Moderate', 'Low')),
    requires_human_inspection BOOLEAN DEFAULT TRUE,
    human_inspection_status VARCHAR(50) DEFAULT 'pending' CHECK (human_inspection_status IN ('pending', 'inspected_accepted', 'inspected_rejected')),
    inspector_id UUID REFERENCES users(id) ON DELETE SET NULL,
    inspector_name VARCHAR(255),
    inspection_notes TEXT,
    inspection_timestamp TIMESTAMP WITH TIME ZONE,
    assessment_timestamp TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    storage_guidance TEXT,
    fssai_guidelines TEXT[],
    disclaimer TEXT NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_food_quality_donor ON food_quality_assessments(donor_id);
CREATE INDEX IF NOT EXISTS idx_food_quality_donation ON food_quality_assessments(donation_id);
CREATE INDEX IF NOT EXISTS idx_food_quality_assessment ON food_quality_assessments(visual_assessment);
CREATE INDEX IF NOT EXISTS idx_food_quality_status ON food_quality_assessments(human_inspection_status);

-- ============================================================================
-- SMART BACKUP DELIVERY MANAGEMENT SYSTEM SCHEMA EXTENSIONS
-- ============================================================================

-- 16. NGO OWNED VEHICLES
CREATE TABLE IF NOT EXISTS ngo_vehicles (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    ngo_id UUID NOT NULL REFERENCES ngo_profiles(id) ON DELETE CASCADE,
    vehicle_type VARCHAR(50) NOT NULL,
    registration_number VARCHAR(50) NOT NULL,
    driver_name VARCHAR(255) NOT NULL,
    driver_contact VARCHAR(50) NOT NULL,
    capacity_kg DOUBLE PRECISION NOT NULL,
    availability_status VARCHAR(30) NOT NULL DEFAULT 'available' CHECK (availability_status IN ('available', 'assigned', 'offline')),
    current_location TEXT NOT NULL,
    latitude DOUBLE PRECISION NOT NULL,
    longitude DOUBLE PRECISION NOT NULL,
    assigned_donation_id UUID REFERENCES donations(id) ON DELETE SET NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_ngo_vehicles_ngo ON ngo_vehicles(ngo_id);

-- 17. VERIFIED DELIVERY PARTNERS
CREATE TABLE IF NOT EXISTS delivery_partners (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    organization_name VARCHAR(255) NOT NULL,
    owner_name VARCHAR(255) NOT NULL,
    contact_number VARCHAR(50) NOT NULL,
    email VARCHAR(255) NOT NULL,
    service_locations TEXT[] DEFAULT ARRAY['Bagalkote']::TEXT[],
    current_location TEXT NOT NULL,
    latitude DOUBLE PRECISION NOT NULL,
    longitude DOUBLE PRECISION NOT NULL,
    availability_status VARCHAR(30) NOT NULL DEFAULT 'available' CHECK (availability_status IN ('available', 'busy', 'offline')),
    verification_status VARCHAR(30) NOT NULL DEFAULT 'pending' CHECK (verification_status IN ('pending', 'verified', 'rejected', 'suspended')),
    verification_documents TEXT[] DEFAULT ARRAY[]::TEXT[],
    verification_notes TEXT,
    rating DOUBLE PRECISION DEFAULT 5.0,
    total_deliveries_completed INT DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_delivery_partners_user ON delivery_partners(user_id);
CREATE INDEX IF NOT EXISTS idx_delivery_partners_status ON delivery_partners(verification_status);

-- 18. DELIVERY PARTNER VEHICLES
CREATE TABLE IF NOT EXISTS partner_vehicles (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    partner_id UUID NOT NULL REFERENCES delivery_partners(id) ON DELETE CASCADE,
    vehicle_type VARCHAR(50) NOT NULL,
    registration_number VARCHAR(50) NOT NULL,
    driver_name VARCHAR(255) NOT NULL,
    driver_contact VARCHAR(50) NOT NULL,
    capacity_kg DOUBLE PRECISION NOT NULL,
    availability_status VARCHAR(30) NOT NULL DEFAULT 'available' CHECK (availability_status IN ('available', 'assigned', 'offline')),
    current_location TEXT NOT NULL,
    latitude DOUBLE PRECISION NOT NULL,
    longitude DOUBLE PRECISION NOT NULL,
    assigned_donation_id UUID REFERENCES donations(id) ON DELETE SET NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_partner_vehicles_partner ON partner_vehicles(partner_id);

-- 19. BACKUP DELIVERY REQUESTS
CREATE TABLE IF NOT EXISTS backup_delivery_requests (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    donation_id UUID NOT NULL REFERENCES donations(id) ON DELETE CASCADE,
    task_id UUID REFERENCES volunteer_tasks(id) ON DELETE SET NULL,
    accepting_ngo_id UUID NOT NULL REFERENCES ngo_profiles(id) ON DELETE CASCADE,
    option_type VARCHAR(40) NOT NULL CHECK (option_type IN ('expanded_volunteer', 'ngo_vehicle', 'partner_ngo', 'delivery_partner')),
    target_provider_id VARCHAR(100) NOT NULL,
    target_vehicle_id VARCHAR(100),
    target_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
    target_name VARCHAR(255) NOT NULL,
    distance_km DOUBLE PRECISION,
    estimated_travel_mins INT,
    status VARCHAR(30) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'rejected', 'cancelled', 'expired')),
    requested_by_user_id UUID NOT NULL REFERENCES users(id),
    notes TEXT,
    response_reason TEXT,
    expires_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    responded_at TIMESTAMP WITH TIME ZONE,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_backup_requests_donation ON backup_delivery_requests(donation_id);
CREATE INDEX IF NOT EXISTS idx_backup_requests_ngo ON backup_delivery_requests(accepting_ngo_id);

-- 20. BACKUP DELIVERY ASSIGNMENTS
CREATE TABLE IF NOT EXISTS backup_delivery_assignments (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    donation_id UUID NOT NULL REFERENCES donations(id) ON DELETE CASCADE,
    request_id UUID REFERENCES backup_delivery_requests(id) ON DELETE SET NULL,
    accepting_ngo_id UUID NOT NULL REFERENCES ngo_profiles(id) ON DELETE CASCADE,
    assignment_method VARCHAR(40) NOT NULL CHECK (assignment_method IN ('volunteer', 'expanded_volunteer', 'ngo_vehicle', 'partner_ngo', 'delivery_partner', 'admin_manual')),
    provider_id VARCHAR(100) NOT NULL,
    provider_name VARCHAR(255) NOT NULL,
    provider_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
    vehicle_id VARCHAR(100),
    vehicle_registration VARCHAR(50),
    vehicle_type VARCHAR(50),
    driver_name VARCHAR(255),
    driver_contact VARCHAR(50),
    assisting_ngo_id UUID REFERENCES ngo_profiles(id) ON DELETE SET NULL,
    assisting_ngo_name VARCHAR(255),
    status VARCHAR(30) NOT NULL DEFAULT 'assigned' CHECK (status IN ('assigned', 'pickup_started', 'food_collected', 'in_transit', 'delivered', 'confirmed', 'failed', 'cancelled')),
    estimated_distance_km DOUBLE PRECISION,
    estimated_duration_mins INT,
    estimated_arrival_time TIMESTAMP WITH TIME ZONE,
    confirmed_arrival_time TIMESTAMP WITH TIME ZONE,
    assigned_by_user_id UUID NOT NULL REFERENCES users(id),
    notes TEXT,
    failure_reason TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_backup_assignments_donation ON backup_delivery_assignments(donation_id);

-- 21. DELIVERY STATUS HISTORY
CREATE TABLE IF NOT EXISTS delivery_status_history (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    donation_id UUID NOT NULL REFERENCES donations(id) ON DELETE CASCADE,
    assignment_id UUID REFERENCES backup_delivery_assignments(id) ON DELETE SET NULL,
    status VARCHAR(60) NOT NULL,
    timestamp TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_by_user_id VARCHAR(100) NOT NULL,
    updated_by_name VARCHAR(255) NOT NULL,
    updated_by_role VARCHAR(40) NOT NULL,
    assignment_method VARCHAR(40),
    notes TEXT
);
CREATE INDEX IF NOT EXISTS idx_delivery_status_history_donation ON delivery_status_history(donation_id);
