# FaceIO Setup Instructions

The application currently uses a placeholder FaceIO App ID. To enable facial recognition features, you need to set up a real FaceIO account.

## Quick Setup (5 minutes)

1. **Create FaceIO Account**
   - Visit: https://faceio.net/
   - Click "Get Started" or "Sign Up"
   - Create account with email or GitHub

2. **Create New Application**
   - Go to the [FaceIO Console](https://console.faceio.net/)
   - Click "Create Application"
   - Fill in application details:
     - Name: `College Biometric Attendance`
     - Description: `Attendance management system for educational institutions`
     - Website: `http://localhost:3000` (for development)

3. **Configure Application Settings**
   - **Allowed Domains**: Add `localhost:3000` for development
   - **Security Settings**: 
     - Enable "Duplication Detection"
     - Set "Pin Code Length" to 6 digits (optional)
     - Enable "Age Approximation" if needed for age verification

4. **Get Your App ID**
   - Copy your Application ID (looks like: `fio12345`)
   - Update `.env.local` file:
     ```
     NEXT_PUBLIC_FACEIO_APP_ID=your_app_id_here
     ```

5. **Production Setup**
   - Add your production domain to "Allowed Domains"
   - Update NEXTAUTH_URL for production
   - Enable additional security features as needed

## Important Notes

- **Free Tier Limits**: 
  - 1,000 facial recognitions per month
  - 100 unique faces
  - Basic support

- **Security**: 
  - FaceIO stores encrypted facial templates, not actual photos
  - All data is processed securely in the cloud
  - No facial images are stored in your database

- **Browser Compatibility**: 
  - Requires HTTPS in production
  - Works on modern browsers with camera support
  - Mobile-friendly

## Testing Without FaceIO

If you want to test the app without setting up FaceIO:
1. The app will show mock face recognition (simulation mode)
2. Face registration will be bypassed
3. All other features will work normally

## Troubleshooting

- **Camera Access Denied**: Users need to allow camera permissions
- **Face Recognition Fails**: Ensure good lighting conditions
- **Domain Not Allowed**: Check that your domain is added to FaceIO console
- **App ID Invalid**: Verify the App ID is correctly copied to `.env.local`
