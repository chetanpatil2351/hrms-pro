-- Init script for Testcontainers PostgreSQL integration tests
-- Create a privileged migration_owner role (login) to run Flyway migrations
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'migration_owner') THEN
        CREATE ROLE migration_owner LOGIN PASSWORD 'migration_test_password' CREATEDB CREATEROLE;
    END IF;
END $$;

-- Grant full privileges on the test database to migration_owner and make it owner
GRANT ALL PRIVILEGES ON DATABASE hrms_db TO migration_owner;
ALTER DATABASE hrms_db OWNER TO migration_owner;
-- Create restricted application role with a test-only password.
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'hrms_app') THEN
        CREATE ROLE hrms_app
            LOGIN
            PASSWORD 'hrms_app_test_password'
            NOINHERIT
            NOSUPERUSER
            NOCREATEDB
            NOCREATEROLE
            NOREPLICATION
            NOBYPASSRLS;
    END IF;
END $$;