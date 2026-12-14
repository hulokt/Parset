// New group form: name, avatar, and member limits.
import React, { useEffect, useState } from 'react';
import ChatAvatar from './ChatAvatar';
import ProfileAvatarPickerModal from '../../components/account/ProfileAvatarPickerModal';

export default function ChatCreateGroupForm({ onCreateGroup, onCancel, loading }) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [allowInvites, setAllowInvites] = useState(false);
  const [maxMembers, setMaxMembers] = useState(50);
  const [error, setError] = useState(null);
  const [avatarFile, setAvatarFile] = useState(null);
  const [avatarPreview, setAvatarPreview] = useState(null);
  const [avatarPickFile, setAvatarPickFile] = useState(null);

  useEffect(() => {
    if (!avatarFile) {
      setAvatarPreview(null);
      return undefined;
    }
    const url = URL.createObjectURL(avatarFile);
    setAvatarPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [avatarFile]);

  const handleAvatarFileSelect = (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setAvatarPickFile(file);
  };

  const handleAvatarConfirm = async (croppedFile) => {
    setAvatarFile(croppedFile);
    setAvatarPickFile(null);
  };

  const handleRemovePhoto = () => {
    setAvatarFile(null);
    setAvatarPreview(null);
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    setError(null);
    const trimmed = name.trim();
    if (!trimmed) {
      setError('Group name is required');
      return;
    }
    try {
      await onCreateGroup({
        name: trimmed,
        description: description.trim(),
        allow_member_invites: allowInvites,
        max_members: Math.min(50, Math.max(2, parseInt(maxMembers, 10) || 50)),
        avatarFile: avatarFile || null,
      });
      setName('');
      setDescription('');
      setAvatarFile(null);
      setAvatarPreview(null);
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <>
      <form className="chat-create-group-form" onSubmit={handleCreate}>
        <div className="chat-create-group-photo">
          <ChatAvatar
            profile={{ display_name: name || 'Group', avatar_url: avatarPreview }}
            isGroup
            size={56}
          />
          <div className="chat-create-group-photo__actions">
            <label className="chat-btn chat-btn-sm">
              {avatarFile ? 'Change photo' : 'Add group photo'}
              <input
                type="file"
                className="hidden"
                accept="image/jpeg,image/png,image/webp"
                disabled={loading}
                onChange={handleAvatarFileSelect}
              />
            </label>
            {avatarFile && (
              <button type="button" className="chat-btn chat-btn-sm" disabled={loading} onClick={handleRemovePhoto}>
                Remove
              </button>
            )}
          </div>
        </div>
        <input
          className="chat-input"
          maxLength={40}
          placeholder="Group name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          autoFocus
        />
        <textarea
          className="chat-textarea"
          maxLength={200}
          rows={2}
          placeholder="Description (optional)"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
        />
        <label className="text-xs block">
          Max members (2–50)
          <input
            type="number"
            min={2}
            max={50}
            className="chat-input mt-1"
            value={maxMembers}
            onChange={(e) => setMaxMembers(e.target.value)}
          />
        </label>
        <label className="flex items-center gap-2 text-xs">
          <input
            type="checkbox"
            checked={allowInvites}
            onChange={(e) => setAllowInvites(e.target.checked)}
          />
          Allow members to invite others
        </label>
        <p className="text-[11px] text-[var(--chat-muted)] m-0">
          After creating, open group settings to invite people from your contacts.
        </p>
        {error && <div className="chat-alert chat-alert-error">{error}</div>}
        <div className="chat-create-group-form__actions">
          <button type="button" className="chat-btn" onClick={onCancel} disabled={loading}>
            Cancel
          </button>
          <button type="submit" className="chat-btn chat-btn-primary" disabled={loading}>
            Create group
          </button>
        </div>
      </form>
      <ProfileAvatarPickerModal
        open={Boolean(avatarPickFile)}
        file={avatarPickFile}
        busy={loading}
        onClose={() => {
          if (!loading) setAvatarPickFile(null);
        }}
        onConfirm={handleAvatarConfirm}
      />
    </>
  );
}
