import { NextRequest, NextResponse } from 'next/server';

export async function GET() {
  try {
    const apiKey = process.env.NEXT_PUBLIC_FACEPP_API_KEY;
    const apiSecret = process.env.FACEPP_API_SECRET;

    if (!apiKey || !apiSecret) {
      return NextResponse.json({
        status: 'error',
        message: 'Face++ API credentials not configured',
        configured: false,
        demo_mode: true
      });
    }

    // Test basic API connectivity (without making actual API calls)
    return NextResponse.json({
      status: 'success',
      message: 'Face++ API credentials are configured',
      configured: true,
      demo_mode: false,
      api_key: apiKey.substring(0, 8) + '...' + apiKey.substring(apiKey.length - 4),
      endpoints: {
        detect: 'https://api-us.faceplusplus.com/facepp/v3/detect',
        compare: 'https://api-us.faceplusplus.com/facepp/v3/compare'
      }
    });
    
  } catch (error) {
    console.error('Face++ test error:', error);
    return NextResponse.json({
      status: 'error',
      message: 'Failed to test Face++ configuration',
      error: error instanceof Error ? error.message : 'Unknown error'
    }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const apiKey = process.env.NEXT_PUBLIC_FACEPP_API_KEY;
    const apiSecret = process.env.FACEPP_API_SECRET;

    if (!apiKey || !apiSecret) {
      return NextResponse.json({
        status: 'error',
        message: 'Face++ API credentials not configured'
      }, { status: 400 });
    }

    // Get the uploaded image
    const formData = await request.formData();
    const imageFile = formData.get('image') as File;

    if (!imageFile) {
      return NextResponse.json({
        status: 'error',
        message: 'No image file provided'
      }, { status: 400 });
    }

    // Create FormData for Face++ API
    const faceApiFormData = new FormData();
    faceApiFormData.append('api_key', apiKey);
    faceApiFormData.append('api_secret', apiSecret);
    faceApiFormData.append('image_file', imageFile);
    faceApiFormData.append('return_attributes', 'age,gender,emotion');

    // Call Face++ Detect API
    const response = await fetch('https://api-us.faceplusplus.com/facepp/v3/detect', {
      method: 'POST',
      body: faceApiFormData
    });

    const result = await response.json();

    if (result.error_message) {
      return NextResponse.json({
        status: 'error',
        message: `Face++ API Error: ${result.error_message}`,
        facepp_error: result
      }, { status: 400 });
    }

    return NextResponse.json({
      status: 'success',
      message: `Detected ${result.faces?.length || 0} face(s)`,
      faces: result.faces || [],
      image_info: result.image_id ? {
        image_id: result.image_id,
        request_id: result.request_id
      } : null
    });

  } catch (error) {
    console.error('Face++ API test error:', error);
    return NextResponse.json({
      status: 'error',
      message: 'Failed to test Face++ API',
      error: error instanceof Error ? error.message : 'Unknown error'
    }, { status: 500 });
  }
}
