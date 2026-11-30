export type Pose = 'front' | 'walk' | 'side' | 'selfie';
export type Style = 'clean' | 'editorial' | 'street';

export type Design = {
  id: string;
  userId: string;
  garmentName: string;
  originalImage: string;
  personImage?: string | null;
  category?: 'tops' | 'bottoms' | 'one-pieces';
  resultImage?: string | null;
  modelId: string;
  pose: Pose;
  style: Style;
  provider: string;
  status: 'uploaded' | 'queued' | 'processing' | 'completed' | 'failed';
  createdAt: string;
};

export type ModelTemplate = {
  id: string;
  name: string;
  description: string;
  accent: string;
};
