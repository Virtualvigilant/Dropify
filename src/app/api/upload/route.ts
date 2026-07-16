import { NextResponse } from 'next/server';
import { writeFile, mkdir } from 'fs/promises';
import { join } from 'path';
import { getSupabaseAdmin } from '@/lib/supabase';

export async function POST(request: Request) {
  try {
    const formData = await request.formData();
    const file = formData.get('file') as File | null;

    if (!file) {
      return NextResponse.json({ error: 'No file uploaded' }, { status: 400 });
    }

    const bytes = await file.arrayBuffer();
    const buffer = Buffer.from(bytes);

    // Create unique filename
    const uniqueSuffix = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
    const originalName = file.name;
    const extension = originalName.substring(originalName.lastIndexOf('.'));
    const filename = `${uniqueSuffix}${extension}`;

    // Try uploading to Supabase Storage if configured
    try {
      const supabaseAdmin = getSupabaseAdmin();
      const bucketName = 'uploads';

      // 1. Ensure the bucket exists (create if not)
      try {
        await supabaseAdmin.storage.createBucket(bucketName, {
          public: true,
          fileSizeLimit: 5242880, // 5MB limit
        });
      } catch (bucketErr) {
        // Bucket might already exist, ignore
      }

      // 2. Upload the file to the bucket
      const { data, error } = await supabaseAdmin.storage
        .from(bucketName)
        .upload(filename, buffer, {
          contentType: file.type || 'image/webp',
          cacheControl: '3600',
          upsert: false
        });

      if (error) throw error;

      // 3. Get the public URL for the uploaded file
      const { data: { publicUrl } } = supabaseAdmin.storage
        .from(bucketName)
        .getPublicUrl(filename);

      return NextResponse.json({ url: publicUrl });
    } catch (supabaseErr: any) {
      console.warn('Supabase storage upload failed or not configured, falling back to local filesystem:', supabaseErr.message);

      // Define local path
      const uploadDir = join(process.cwd(), 'public', 'uploads');
      
      // Ensure upload directory exists
      await mkdir(uploadDir, { recursive: true });

      const filePath = join(uploadDir, filename);
      await writeFile(filePath, buffer);

      const publicUrl = `/uploads/${filename}`;
      return NextResponse.json({ url: publicUrl });
    }
  } catch (err: any) {
    console.error('File upload error:', err);
    return NextResponse.json({ error: err.message || 'Failed to upload file' }, { status: 500 });
  }
}
