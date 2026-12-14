// src/pages/admin/CampusSettingsPage.tsx
import React, { useEffect, useState } from 'react';
import { Crosshair, Save } from 'lucide-react';
import { supabase } from '../../lib/supabaseClient';
import { AuthContext } from '../../context/AuthContext';
import { getCurrentPosition } from '../../lib/geofence';
import { sanitizeErrorMessage, sanitizeText } from '../../lib/security';
import PageHeader from '../../components/ui/PageHeader';
import { LoadingSkeleton } from '../../components/ui/FeedbackStates';

const CampusSettingsPage: React.FC = () => {
  const { role } = React.useContext(AuthContext);
  const [settingId, setSettingId] = useState<string | null>(null);
  const [campusName, setCampusName] = useState('E-Institute Campus');
  const [latitude, setLatitude] = useState('');
  const [longitude, setLongitude] = useState('');
  const [radiusMeters, setRadiusMeters] = useState('200');
  const [loading, setLoading] = useState(true);
  const [locating, setLocating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  useEffect(() => {
    if (role !== 'ADMIN') return;
    const loadSettings = async () => {
      setLoading(true);
      setError(null);
      const { data, error: fetchErr } = await supabase
        .from('campus_settings')
        .select('id,campus_name,latitude,longitude,radius_meters')
        .limit(1)
        .maybeSingle();

      if (fetchErr) {
        setError(sanitizeErrorMessage(fetchErr, 'Unable to load campus settings.'));
      } else if (data) {
        setSettingId(data.id);
        setCampusName(data.campus_name);
        setLatitude(String(data.latitude));
        setLongitude(String(data.longitude));
        setRadiusMeters(String(data.radius_meters));
      }
      setLoading(false);
    };
    loadSettings();
  }, [role]);

  const handleUseCurrentLocation = async () => {
    setError(null);
    setSuccess(null);
    setLocating(true);
    try {
      const pos = await getCurrentPosition();
      setLatitude(String(pos.lat));
      setLongitude(String(pos.lng));
    } catch (err: any) {
      setError(sanitizeErrorMessage(err, 'Unable to read current GPS coordinates.'));
    } finally {
      setLocating(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    setError(null);
    setSuccess(null);

    const lat = Number(latitude);
    const lng = Number(longitude);
    const rad = Number(radiusMeters);
    if (!Number.isFinite(lat) || lat < -90 || lat > 90) {
      setError('Latitude must be a valid coordinate between -90 and 90.');
      return;
    }
    if (!Number.isFinite(lng) || lng < -180 || lng > 180) {
      setError('Longitude must be a valid coordinate between -180 and 180.');
      return;
    }
    if (!Number.isFinite(rad) || rad < 10 || rad > 50000) {
      setError('Allowed radius must be between 10 and 50,000 meters.');
      return;
    }

    setSaving(true);
    const payload = {
      campus_name: sanitizeText(campusName, 120) || 'E-Institute Campus',
      latitude: lat,
      longitude: lng,
      radius_meters: Math.round(rad),
      updated_at: new Date().toISOString(),
    };

    const { data, error: saveErr } = settingId
      ? await supabase.from('campus_settings').update(payload).eq('id', settingId).select('id').single()
      : await supabase.from('campus_settings').insert(payload).select('id').single();

    setSaving(false);
    if (saveErr) {
      setError(sanitizeErrorMessage(saveErr, 'Unable to save campus geofence settings.'));
      return;
    }
    if (data?.id) setSettingId(data.id);
    setSuccess('Campus geofence settings saved.');
  };

  if (role !== 'ADMIN') return <p role="alert" className="alert-error">Access denied.</p>;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Campus Settings (Geofencing)"
        subtitle="Configure institutional GPS coordinates and attendance radius bounds."
        backTo="/admin"
      />

      {error && <div role="alert" className="alert-error max-w-lg">{error}</div>}
      {success && <div role="status" className="alert-success max-w-lg">{success}</div>}

      {loading ? (
        <div className="max-w-lg">
          <LoadingSkeleton rows={4} />
        </div>
      ) : (
        <form onSubmit={handleSave} className="card-fintech max-w-lg space-y-4">
          <div>
            <label htmlFor="campus-name" className="form-label">
              Campus Name <span className="text-rose-600 dark:text-rose-400" aria-hidden="true">*</span>
            </label>
            <input
              id="campus-name"
              required
              maxLength={120}
              placeholder="e.g. Main Institute Campus"
              value={campusName}
              onChange={(e) => setCampusName(e.target.value)}
              className="w-full"
            />
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="campus-lat" className="form-label">
                Latitude <span className="text-rose-600 dark:text-rose-400" aria-hidden="true">*</span>
              </label>
              <input
                id="campus-lat"
                type="number"
                step="any"
                min={-90}
                max={90}
                required
                placeholder="e.g. 19.0760"
                value={latitude}
                onChange={(e) => setLatitude(e.target.value)}
                className="w-full"
              />
            </div>
            <div>
              <label htmlFor="campus-lng" className="form-label">
                Longitude <span className="text-rose-600 dark:text-rose-400" aria-hidden="true">*</span>
              </label>
              <input
                id="campus-lng"
                type="number"
                step="any"
                min={-180}
                max={180}
                required
                placeholder="e.g. 72.8777"
                value={longitude}
                onChange={(e) => setLongitude(e.target.value)}
                className="w-full"
              />
            </div>
          </div>
          <div>
            <label htmlFor="campus-radius" className="form-label">
              Allowed Radius (meters) <span className="text-rose-600 dark:text-rose-400" aria-hidden="true">*</span>
            </label>
            <input
              id="campus-radius"
              type="number"
              min={10}
              max={50000}
              step={1}
              required
              placeholder="200"
              value={radiusMeters}
              onChange={(e) => setRadiusMeters(e.target.value)}
              className="w-full"
            />
          </div>
          <div className="flex flex-wrap gap-2.5 pt-2">
            <button
              type="button"
              disabled={locating || saving}
              onClick={handleUseCurrentLocation}
              className="btn-fintech-secondary text-xs sm:text-sm"
            >
              <Crosshair className={`h-4 w-4 ${locating ? 'animate-spin' : ''}`} aria-hidden="true" />
              <span>{locating ? 'Detecting GPS…' : 'Use Current GPS Location'}</span>
            </button>
            <button type="submit" disabled={saving || locating} className="btn-fintech text-xs sm:text-sm">
              <Save className="h-4 w-4" aria-hidden="true" />
              <span>{saving ? 'Saving…' : 'Save Campus Settings'}</span>
            </button>
          </div>
        </form>
      )}
    </div>
  );
};

export default CampusSettingsPage;
