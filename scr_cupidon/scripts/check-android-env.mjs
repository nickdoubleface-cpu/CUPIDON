import dotenv from 'dotenv';
import fs from 'node:fs';

dotenv.config({ path: '.env.local' });
dotenv.config({ path: '.env' });

const apiBaseUrl = process.env.VITE_API_BASE_URL?.trim();
if (!apiBaseUrl) {
  console.error('Set VITE_API_BASE_URL to the deployed HTTPS backend before building Android.');
  process.exit(1);
}

let parsedUrl;
try {
  parsedUrl = new URL(apiBaseUrl);
} catch {
  console.error('VITE_API_BASE_URL must be a valid HTTPS URL.');
  process.exit(1);
}

if (parsedUrl.protocol !== 'https:' || parsedUrl.username || parsedUrl.password) {
  console.error('VITE_API_BASE_URL must be HTTPS and must not contain credentials.');
  process.exit(1);
}

const googleServicesPath = 'android/app/google-services.json';
if (!fs.existsSync(googleServicesPath)) {
  console.error(
    'Add the Firebase Android app configuration at android/app/google-services.json before building Android.',
  );
  process.exit(1);
}

let googleServices;
try {
  googleServices = JSON.parse(fs.readFileSync(googleServicesPath, 'utf8'));
} catch {
  console.error('android/app/google-services.json must be valid JSON.');
  process.exit(1);
}

const androidClient = googleServices.client?.find(
  (client) =>
    client.client_info?.android_client_info?.package_name === 'com.cupidon.mobile',
);
if (!androidClient) {
  console.error(
    'Register com.cupidon.mobile as an Android app in Firebase and download its google-services.json.',
  );
  process.exit(1);
}

if (!androidClient.oauth_client?.some((client) => client.client_type === 3)) {
  console.error(
    'Enable Google sign-in and configure the Firebase Web OAuth client in google-services.json.',
  );
  process.exit(1);
}
