import { useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { Trash2, Upload, X } from 'lucide-react';
import type { ActivityLevel, LivingEnvironment, Pet, PetSpecies } from '../types.ts';
import { processPetPhotoFile } from '../lib/imageUtils.ts';
import { PetAvatar } from './PetAvatar.tsx';

export interface PetPhotoAction {
  imageDataUrl?: string;
  removePhoto?: boolean;
}

interface PetFormModalProps {
  initialPet?: Pet | null;
  onClose: () => void;
  onSave: (
    payload: Omit<Pet, 'id' | 'userId' | 'createdAt' | 'updatedAt' | 'analysis' | 'photoUrl'>,
    photoAction: PetPhotoAction
  ) => Promise<void>;
}

const SPECIES_OPTIONS: PetSpecies[] = [
  'Dog',
  'Cat',
  'Rabbit',
  'Bird',
  'Small Mammal',
  'Reptile',
  'Fish',
];

const ACTIVITY_OPTIONS: ActivityLevel[] = ['Low', 'Moderate', 'High', 'Very High'];
const ENV_OPTIONS: LivingEnvironment[] = ['Indoor', 'Outdoor', 'Indoor & Outdoor'];

const inputCls =
  'w-full h-10 px-3 rounded-lg bg-white dark:bg-[#0F172A] border border-slate-300 dark:border-slate-600 text-sm text-slate-800 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-sky-600 dark:focus:border-sky-500';
const labelCls = 'block text-sm font-medium text-slate-800 dark:text-slate-200 mb-1.5';

export function PetFormModal({ initialPet, onClose, onSave }: PetFormModalProps) {
  const [name, setName] = useState(initialPet?.name ?? '');
  const [species, setSpecies] = useState<PetSpecies>(initialPet?.species ?? 'Dog');
  const [breed, setBreed] = useState(
    initialPet?.breed === 'Mixed / Unspecified' ? '' : (initialPet?.breed ?? '')
  );
  const [birthDate, setBirthDate] = useState(initialPet?.birthDate ?? '');
  const [weight, setWeight] = useState(initialPet ? String(initialPet.weight) : '');
  const [weightUnit, setWeightUnit] = useState<'kg' | 'lb'>(initialPet?.weightUnit ?? 'kg');
  const [sex, setSex] = useState<'Female' | 'Male' | 'Unknown'>(initialPet?.sex ?? 'Unknown');
  const [neutered, setNeutered] = useState(initialPet?.neutered ?? false);
  const [activityLevel, setActivityLevel] = useState<ActivityLevel>(
    initialPet?.activityLevel ?? 'Moderate'
  );
  const [environment, setEnvironment] = useState<LivingEnvironment>(
    initialPet?.environment ?? 'Indoor'
  );
  const [dietPreference, setDietPreference] = useState(initialPet?.dietPreference ?? '');
  const [allergiesAndConditions, setAllergiesAndConditions] = useState(
    initialPet?.allergiesAndConditions ?? ''
  );
  const [vetClinic, setVetClinic] = useState(initialPet?.vetClinic ?? '');
  const [microchipId, setMicrochipId] = useState(initialPet?.microchipId ?? '');
  const [pendingPhotoDataUrl, setPendingPhotoDataUrl] = useState<string | null>(null);
  const [removeExistingPhoto, setRemoveExistingPhoto] = useState(false);
  const [processingPhoto, setProcessingPhoto] = useState(false);
  const [photoError, setPhotoError] = useState('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const previewPhotoUrl =
    pendingPhotoDataUrl ?? (removeExistingPhoto ? undefined : initialPet?.photoUrl);
  const hasCustomPhoto = Boolean(previewPhotoUrl);

  const handlePhotoChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setPhotoError('');
    setProcessingPhoto(true);
    try {
      const dataUrl = await processPetPhotoFile(file);
      setPendingPhotoDataUrl(dataUrl);
      setRemoveExistingPhoto(false);
    } catch (err: unknown) {
      setPhotoError(err instanceof Error ? err.message : 'Unable to process image.');
    } finally {
      setProcessingPhoto(false);
    }
  };

  const handleRemovePhoto = () => {
    setPendingPhotoDataUrl(null);
    setRemoveExistingPhoto(true);
    setPhotoError('');
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    const parsedWeight = Number(weight);
    if (!name.trim()) {
      setError('Please enter your pet’s name.');
      return;
    }
    if (!Number.isFinite(parsedWeight) || parsedWeight <= 0 || parsedWeight > 500) {
      setError('Please enter a valid weight between 0.1 and 500.');
      return;
    }

    setSaving(true);
    try {
      await onSave(
        {
          name: name.trim(),
          species,
          breed: breed.trim() || 'Mixed / Unspecified',
          birthDate,
          weight: parsedWeight,
          weightUnit,
          sex,
          neutered,
          activityLevel,
          environment,
          dietPreference: dietPreference.trim(),
          allergiesAndConditions: allergiesAndConditions.trim(),
          vetClinic: vetClinic.trim(),
          microchipId: microchipId.trim(),
        },
        {
          imageDataUrl: pendingPhotoDataUrl ?? undefined,
          removePhoto: !pendingPhotoDataUrl && removeExistingPhoto,
        }
      );
      onClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to save pet profile.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/35 backdrop-blur-[2px] p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pet-modal-title"
    >
      <div className="w-full max-w-2xl max-h-[90vh] flex flex-col bg-white dark:bg-[#162032] rounded-2xl border border-slate-200 dark:border-slate-700/80 shadow-xl overflow-hidden animate-settle">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-700/80">
          <h2
            id="pet-modal-title"
            className="font-display text-xl font-semibold text-slate-800 dark:text-white"
          >
            {initialPet ? `Edit ${initialPet.name}` : 'Add a pet profile'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="h-9 w-9 flex items-center justify-center rounded-lg text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-800 dark:hover:text-white transition-colors cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="overflow-y-auto px-6 py-5 space-y-5">
          {/* Profile photo upload */}
          <div className="flex flex-col sm:flex-row sm:items-center gap-4 pb-5 border-b border-slate-200 dark:border-slate-700/80">
            <PetAvatar
              species={species}
              name={name || 'Pet'}
              photoUrl={previewPhotoUrl}
              size="lg"
            />
            <div className="space-y-2 min-w-0">
              <div>
                <div className="text-sm font-medium text-slate-800 dark:text-white">
                  Profile photo
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  JPG, PNG, or WebP · Max 5 MB. Cropped automatically to a square portrait.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handlePhotoChange}
                  className="hidden"
                />
                <button
                  type="button"
                  disabled={processingPhoto}
                  onClick={() => fileInputRef.current?.click()}
                  className="h-9 px-3.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#1E293B] hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-medium text-slate-800 dark:text-slate-200 inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-60"
                >
                  <Upload size={14} />
                  {processingPhoto
                    ? 'Processing…'
                    : hasCustomPhoto
                      ? 'Change photo'
                      : 'Upload photo'}
                </button>
                {hasCustomPhoto && (
                  <button
                    type="button"
                    onClick={handleRemovePhoto}
                    className="h-9 px-3 rounded-lg text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-rose-700 dark:hover:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-950/60 inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <Trash2 size={14} />
                    Remove
                  </button>
                )}
              </div>
              {photoError && (
                <p className="text-xs text-rose-700 dark:text-rose-300">{photoError}</p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="pet-name" className={labelCls}>
                Name
              </label>
              <input
                id="pet-name"
                type="text"
                required
                maxLength={60}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Milo"
                className={inputCls}
              />
            </div>

            <div>
              <label htmlFor="pet-species" className={labelCls}>
                Species
              </label>
              <select
                id="pet-species"
                value={species}
                onChange={(e) => setSpecies(e.target.value as PetSpecies)}
                className={inputCls}
              >
                {SPECIES_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="pet-breed" className={labelCls}>
                Breed or variety
              </label>
              <input
                id="pet-breed"
                type="text"
                maxLength={80}
                value={breed}
                onChange={(e) => setBreed(e.target.value)}
                placeholder="e.g. Golden Retriever, Tabby"
                className={inputCls}
              />
            </div>

            <div>
              <label htmlFor="pet-birth" className={labelCls}>
                Date of birth
              </label>
              <input
                id="pet-birth"
                type="date"
                value={birthDate}
                onChange={(e) => setBirthDate(e.target.value)}
                className={`${inputCls} tabular-nums`}
              />
            </div>

            <div>
              <label htmlFor="pet-weight" className={labelCls}>
                Weight
              </label>
              <div className="flex gap-2">
                <input
                  id="pet-weight"
                  type="number"
                  step="0.1"
                  min="0.1"
                  max="500"
                  required
                  value={weight}
                  onChange={(e) => setWeight(e.target.value)}
                  placeholder="0.0"
                  className={`flex-1 ${inputCls} tabular-nums`}
                />
                <select
                  aria-label="Weight unit"
                  value={weightUnit}
                  onChange={(e) => setWeightUnit(e.target.value as 'kg' | 'lb')}
                  className="w-20 h-10 px-2.5 rounded-lg bg-white dark:bg-[#0F172A] border border-slate-300 dark:border-slate-600 text-sm text-slate-800 dark:text-slate-100 focus:border-sky-600 dark:focus:border-sky-500"
                >
                  <option value="kg">kg</option>
                  <option value="lb">lb</option>
                </select>
              </div>
            </div>

            <div>
              <label htmlFor="pet-sex" className={labelCls}>
                Sex
              </label>
              <select
                id="pet-sex"
                value={sex}
                onChange={(e) => setSex(e.target.value as 'Female' | 'Male' | 'Unknown')}
                className={inputCls}
              >
                <option value="Unknown">Prefer not to say / Unknown</option>
                <option value="Female">Female</option>
                <option value="Male">Male</option>
              </select>
            </div>

            <div>
              <label htmlFor="pet-activity" className={labelCls}>
                Activity level
              </label>
              <select
                id="pet-activity"
                value={activityLevel}
                onChange={(e) => setActivityLevel(e.target.value as ActivityLevel)}
                className={inputCls}
              >
                {ACTIVITY_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="pet-env" className={labelCls}>
                Living environment
              </label>
              <select
                id="pet-env"
                value={environment}
                onChange={(e) => setEnvironment(e.target.value as LivingEnvironment)}
                className={inputCls}
              >
                {ENV_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <label className="flex items-center gap-2.5 text-sm text-slate-700 dark:text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={neutered}
              onChange={(e) => setNeutered(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 dark:border-slate-600 accent-sky-600"
            />
            <span>Spayed or neutered</span>
          </label>

          <div className="pt-4 border-t border-slate-200 dark:border-slate-700/80 space-y-4">
            <div>
              <label htmlFor="pet-diet" className={labelCls}>
                Diet & feeding preference
              </label>
              <input
                id="pet-diet"
                type="text"
                maxLength={200}
                value={dietPreference}
                onChange={(e) => setDietPreference(e.target.value)}
                placeholder="e.g. Dry kibble twice daily, wet food evening, grain-free"
                className={inputCls}
              />
            </div>

            <div>
              <label htmlFor="pet-allergies" className={labelCls}>
                Allergies, sensitivities, or medical notes
              </label>
              <textarea
                id="pet-allergies"
                rows={3}
                maxLength={400}
                value={allergiesAndConditions}
                onChange={(e) => setAllergiesAndConditions(e.target.value)}
                placeholder="List any food allergies, joint support needs, medications, or firework anxiety"
                className="w-full px-3 py-2.5 rounded-lg bg-white dark:bg-[#0F172A] border border-slate-300 dark:border-slate-600 text-sm text-slate-800 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-sky-600 dark:focus:border-sky-500 resize-none"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="pet-vet" className={labelCls}>
                  Veterinary clinic (optional)
                </label>
                <input
                  id="pet-vet"
                  type="text"
                  maxLength={120}
                  value={vetClinic}
                  onChange={(e) => setVetClinic(e.target.value)}
                  placeholder="Clinic name or phone"
                  className={inputCls}
                />
              </div>

              <div>
                <label htmlFor="pet-chip" className={labelCls}>
                  Microchip ID (optional)
                </label>
                <input
                  id="pet-chip"
                  type="text"
                  maxLength={60}
                  value={microchipId}
                  onChange={(e) => setMicrochipId(e.target.value)}
                  placeholder="ID number"
                  className={`${inputCls} font-mono`}
                />
              </div>
            </div>
          </div>

          {error && (
            <div
              role="alert"
              className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-sm text-rose-800 dark:text-rose-200"
            >
              {error}
            </div>
          )}

          <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-200 dark:border-slate-700/80">
            <button
              type="button"
              onClick={onClose}
              className="h-10 px-4 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#1E293B] hover:bg-slate-50 dark:hover:bg-slate-800 text-sm font-medium text-slate-700 dark:text-slate-200 transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="h-10 px-5 rounded-lg bg-sky-700 hover:bg-sky-800 dark:bg-sky-600 dark:hover:bg-sky-700 disabled:opacity-60 text-white text-sm font-medium transition-colors cursor-pointer"
            >
              {saving ? 'Saving…' : initialPet ? 'Save changes' : 'Add pet'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
