import mongoose from 'mongoose';

const postSchema = new mongoose.Schema({
  brandModel: { type: String, required: true },
  referenceNumber: { type: String, default: 'Verify Caseback' },
  watchSpecs: { type: String, default: '' },
  caption: { type: String, required: true },
  seoKeywords: { type: [String], default: [] },
  hashtags: { type: [String], default: [] },
  altText: { type: String, default: '' },
  createdAt: { type: Date, default: Date.now }
});

export default mongoose.models.Post || mongoose.model('Post', postSchema);
