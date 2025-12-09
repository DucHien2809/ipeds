/**
 * Prediction API Route
 * 
 * In DEVELOPMENT: Proxies to the local Python backend (localhost:8000)
 * In PRODUCTION (Vercel): This route is overridden by api/predict.py (Python serverless function)
 * 
 * To run locally:
 * 1. Start the Python backend: npm run backend
 * 2. Start Next.js: npm run dev
 * Or use: npm run dev:all (starts both)
 */

import { NextRequest, NextResponse } from "next/server";

const LOCAL_BACKEND_URL = "http://localhost:8000";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    
    // In development, proxy to local Python backend
    const response = await fetch(`${LOCAL_BACKEND_URL}/predict`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error("Backend error:", errorText);
      return NextResponse.json(
        { 
          success: false, 
          error: `Backend error: ${response.status}` 
        },
        { status: response.status }
      );
    }

    const data = await response.json();
    return NextResponse.json(data);
    
  } catch (error: any) {
    console.error("Prediction API error:", error);
    
    // Check if it's a connection error (backend not running)
    if (error.code === "ECONNREFUSED" || error.cause?.code === "ECONNREFUSED") {
      return NextResponse.json(
        {
          success: false,
          error: "Python backend is not running. Please start it with: npm run backend",
        },
        { status: 503 }
      );
    }
    
    return NextResponse.json(
      { 
        success: false, 
        error: error.message || "Internal server error" 
      },
      { status: 500 }
    );
  }
}

export async function GET() {
  try {
    const response = await fetch(`${LOCAL_BACKEND_URL}/`);
    const data = await response.json();
    return NextResponse.json({
      ...data,
      environment: "development",
      note: "In production, this will be handled by Vercel Python serverless function"
    });
  } catch (error: any) {
    if (error.code === "ECONNREFUSED" || error.cause?.code === "ECONNREFUSED") {
      return NextResponse.json({
        status: "error",
        message: "Python backend is not running",
        hint: "Run 'npm run backend' to start the prediction server"
      }, { status: 503 });
    }
    return NextResponse.json({
      status: "error",
      message: error.message
    }, { status: 500 });
  }
}

