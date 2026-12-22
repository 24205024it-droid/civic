import mongoose from 'mongoose';

const counterSchema = new mongoose.Schema({
  _id: { type: String, required: true },
  seq: { type: Number, default: 1000 },
});

counterSchema.statics.nextSequence = async function (name, startOffset = 1000) {
  const updated = await this.findByIdAndUpdate(
    name,
    { $inc: { seq: 1 } },
    { new: true, upsert: true }
  );
  return startOffset + updated.seq;
};

const Counter = mongoose.model('Counter', counterSchema);

export default Counter;
