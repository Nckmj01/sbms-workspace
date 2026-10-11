CREATE TABLE Institutions (
    institution_id SERIAL PRIMARY KEY,
    institution_name VARCHAR(100),
    contact_email VARCHAR(100),
    address TEXT
);

CREATE TABLE Beneficiaries (
    beneficiary_id SERIAL PRIMARY KEY,
    institution_id INT REFERENCES Institutions(institution_id),
    registration_number VARCHAR(50),
    national_identification_number VARCHAR(50),
    full_name VARCHAR(150),
    date_of_birth DATE,
    gender VARCHAR(10),
    contact_information VARCHAR(100),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE Users (
    user_id SERIAL PRIMARY KEY,
    username VARCHAR(50),
    password_hash VARCHAR(255),
    role VARCHAR(20),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE Duplicate_Detection_Results (
    result_id SERIAL PRIMARY KEY,
    existing_record_id INT REFERENCES Beneficiaries(beneficiary_id),
    new_record_id INT REFERENCES Beneficiaries(beneficiary_id),
    reviewed_by_user_id INT REFERENCES Users(user_id),
    similarity_score DECIMAL,
    classification_status VARCHAR(20),
    detected_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE Audit_Logs (
    log_id SERIAL PRIMARY KEY,
    user_id INT REFERENCES Users(user_id),
    action_type VARCHAR(50),
    activity_description TEXT,
    log_timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);