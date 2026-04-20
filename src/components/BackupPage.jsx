import React, { useEffect, useState, useCallback } from 'react';
import { supabase } from '../lib/supabaseClient';
import { 
  Database, 
  History, 
  RotateCcw, 
  Download, 
  Upload, 
  Trash2, 
  Clock, 
  Users, 
  FileText, 
  Shield,
  AlertCircle,
  CheckCircle,
  Info,
  RefreshCw,
  Archive
} from 'lucide-react';

const BackupPage = () => {
  const [backups, setBackups] = useState([]);
  const [backupsLoading, setBackupsLoading] = useState(false);
  const [backupsError, setBackupsError] = useState('');
  const [progressInfo, setProgressInfo] = useState({ show: false, current: 0, total: 0, message: '' });

  // Load backups when component mounts
  useEffect(() => {
    let mounted = true;
    const load = async () => {
      setBackupsLoading(true);
      setBackupsError('');
      try {
        const { data, error } = await supabase
          .from('backup_history')
          .select('id, user_id, data_type, backup_time, row_count, checksum, source_table')
          .order('backup_time', { ascending: false })
          .limit(500);
        if (error) throw error;
        if (mounted) setBackups(Array.isArray(data) ? data : []);
      } catch (e) {
        if (mounted) setBackupsError(e?.message || 'Failed to load backups');
      } finally {
        if (mounted) setBackupsLoading(false);
      }
    };
    load();
    return () => { mounted = false; };
  }, []);

  const runBackupNow = useCallback(async () => {
    // Note: rotate_backups_batch does not exist in the cloud snapshot.
    // The equivalent operation is snapshot_entire_backups_table_simple
    // (which is what the hourly edge function uses).
    try {
      setBackupsLoading(true);
      const { error } = await supabase.rpc('snapshot_entire_backups_table_simple');
      if (error) throw error;
      const { data: refreshed } = await supabase
        .from('backup_history')
        .select('id, user_id, data_type, backup_time, row_count, checksum, source_table')
        .order('backup_time', { ascending: false })
        .limit(500);
      setBackups(Array.isArray(refreshed) ? refreshed : []);
      alert('Backup snapshot created successfully.');
    } catch (e) {
      alert(`Backup failed: ${e?.message || e}`);
    } finally {
      setBackupsLoading(false);
    }
  }, []);

  const restoreFromBackup = useCallback(async (backup) => {
    if (!backup?.id) return;
    if (!confirm('Restore this backup to replace current data? This will truncate the table before restore.')) return;
    try {
      setBackupsLoading(true);
      const { error } = await supabase.rpc('restore_from_backup_history', {
        p_backup_id: backup.id,
        p_user_id: backup.user_id || null,
        p_data_type: backup.data_type,
        p_target_table: null,
        p_truncate: true,
      });
      if (error) throw error;
      alert('Restore completed');
    } catch (e) {
      alert(`Restore failed: ${e?.message || e}`);
    } finally {
      setBackupsLoading(false);
    }
  }, []);

  const pruneBackups = useCallback(async () => {
    try {
      setBackupsLoading(true);
      const { data, error } = await supabase.rpc('prune_backup_history', {});
      if (error) throw error;
      const { data: refreshed } = await supabase
        .from('backup_history')
        .select('id, user_id, data_type, backup_time, row_count, checksum')
        .order('backup_time', { ascending: false });
      setBackups(Array.isArray(refreshed) ? refreshed : []);
      alert('Prune completed');
    } catch (e) {
      alert(`Prune failed: ${e?.message || e}`);
    } finally {
      setBackupsLoading(false);
    }
  }, []);

  const rebuildBackupsAllUsers = useCallback(async () => {
    if (!confirm('This will replace the entire backups table with fresh snapshots for admin users only. Continue?')) return;
    try {
      setBackupsLoading(true);
      const { data, error } = await supabase.rpc('rebuild_backups_simple');
      if (error) throw error;
      alert(data || 'Backups table rebuilt successfully for admin users');
    } catch (e) {
      alert(`Rebuild failed: ${e?.message || e}`);
    } finally {
      setBackupsLoading(false);
    }
  }, []);

  const createRestorableBackup = useCallback(async () => {
    try {
      setBackupsLoading(true);
      setProgressInfo({ show: true, current: 0, total: 3, message: 'Starting backup creation...' });
      
      // Step 1: Get count of backups to snapshot
      setProgressInfo({ show: true, current: 1, total: 3, message: 'Counting records...' });
      const { count, error: countError } = await supabase
        .from('backups')
        .select('*', { count: 'exact', head: true });
      
      if (countError) throw countError;
      
      if (!count || count === 0) {
        throw new Error('No data found in backups table to snapshot');
      }
      
      setProgressInfo({ show: true, current: 2, total: 3, message: `Creating snapshot of ${count} record(s)...` });
      
      // Step 2: Create the snapshot using the RPC function
      const { error: snapshotError } = await supabase.rpc('snapshot_entire_backups_table_simple');
      if (snapshotError) throw snapshotError;
      
      // Step 3: Refresh the backup list
      setProgressInfo({ show: true, current: 3, total: 3, message: 'Refreshing backup list...' });
      const { data: refreshed } = await supabase
        .from('backup_history')
        .select('id, user_id, data_type, backup_time, row_count, checksum, source_table')
        .order('backup_time', { ascending: false })
        .limit(500);
      setBackups(Array.isArray(refreshed) ? refreshed : []);
      
      setProgressInfo({ show: true, current: 3, total: 3, message: `✓ Success! Created snapshot with ${count} record(s)` });
      
      // Keep success message visible for 3 seconds
      setTimeout(() => {
        setProgressInfo({ show: false, current: 0, total: 0, message: '' });
      }, 3000);
    } catch(e) {
      setProgressInfo({ show: true, current: 0, total: 1, message: `✗ Error: ${e?.message || e}` });
      setTimeout(() => {
        setProgressInfo({ show: false, current: 0, total: 0, message: '' });
      }, 5000);
    } finally {
      setBackupsLoading(false);
    }
  }, []);

  // Download all System Snapshot backups from the past 24 hours
  const downloadLast24HoursBackups = useCallback(async () => {
    try {
      setBackupsLoading(true);
      setProgressInfo({ show: true, current: 0, total: 1, message: 'Searching for backups...' });
      
      // Calculate 24 hours ago
      const twentyFourHoursAgo = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
      
      // First, get just the IDs and metadata (lightweight query)
      const { data: backupMetadata, error: metaError } = await supabase
        .from('backup_history')
        .select('id, backup_time, row_count, checksum')
        .eq('source_table', 'backups')
        .gte('backup_time', twentyFourHoursAgo)
        .order('backup_time', { ascending: false });
      
      if (metaError) throw metaError;
      
      if (!backupMetadata || backupMetadata.length === 0) {
        setProgressInfo({ show: true, current: 0, total: 1, message: '✗ No System Snapshot backups found in the past 24 hours' });
        setTimeout(() => {
          setProgressInfo({ show: false, current: 0, total: 0, message: '' });
        }, 3000);
        return;
      }
      
      setProgressInfo({ show: true, current: 0, total: backupMetadata.length, message: `Found ${backupMetadata.length} backup(s). Opening folder picker...` });
      
      // Check if File System Access API is supported
      const supportsFileSystemAPI = 'showDirectoryPicker' in window;
      
      let dirHandle = null;
      if (supportsFileSystemAPI) {
        try {
          // Try to get stored directory handle from previous session
          const savedDirHandle = localStorage.getItem('satlog:backupDirHandle');
          
          // Ask user to select the folder once at the beginning
          dirHandle = await window.showDirectoryPicker({
            mode: 'readwrite',
            startIn: 'desktop',
            id: 'backup-downloads' // Remembers last location per browser
          });
          
        } catch (fsError) {
          if (fsError.name === 'AbortError') {
            setProgressInfo({ show: true, current: 0, total: 1, message: '✗ Folder selection cancelled' });
            setTimeout(() => {
              setProgressInfo({ show: false, current: 0, total: 0, message: '' });
            }, 2000);
            setBackupsLoading(false);
            return;
          }
          throw fsError;
        }
      }
      
      // Fetch and save each backup individually to avoid timeout
      let successCount = 0;
      let failCount = 0;
      let skippedCount = 0;
      
      for (let i = 0; i < backupMetadata.length; i++) {
        let retryCount = 0;
        const maxRetries = 3;
        let success = false;
        
        while (!success && retryCount < maxRetries) {
          try {
            const meta = backupMetadata[i];
            
            setProgressInfo({ 
              show: true, 
              current: i + 1, 
              total: backupMetadata.length, 
              message: `Saving backup ${i + 1}/${backupMetadata.length}${retryCount > 0 ? ` (retry ${retryCount})` : ''}...` 
            });
            
            // Fetch full backup data one at a time with timeout handling
            const { data: fullBackup, error: fetchError } = await supabase
              .from('backup_history')
              .select('*')
              .eq('id', meta.id)
              .single();
            
            if (fetchError) {
              throw fetchError;
            }
            
            // Format: backup_H-MMam/pm_DD_MonthName_YYYY.json
            const backupDate = new Date(fullBackup.backup_time);
            let hours = backupDate.getHours();
            const minutes = String(backupDate.getMinutes()).padStart(2, '0');
            const ampm = hours >= 12 ? 'pm' : 'am';
            hours = hours % 12;
            hours = hours ? hours : 12; // the hour '0' should be '12'
            const day = String(backupDate.getDate()).padStart(2, '0');
            const monthNames = ['January', 'February', 'March', 'April', 'May', 'June', 
                               'July', 'August', 'September', 'October', 'November', 'December'];
            const month = monthNames[backupDate.getMonth()];
            const year = backupDate.getFullYear();
            
            const filename = `backup_${hours}-${minutes}${ampm}_${day}_${month}_${year}.json`;
            
            if (dirHandle) {
              // Check if file already exists
              let fileExists = false;
              try {
                await dirHandle.getFileHandle(filename, { create: false });
                fileExists = true;
              } catch (e) {
                // File doesn't exist, which is fine
              }
              
              if (fileExists) {
                // Skip existing file to keep old backups
                skippedCount++;
                success = true;
                break;
              }
              
              // Save to selected folder (only if file doesn't exist)
              const fileHandle = await dirHandle.getFileHandle(filename, { create: true });
              const writable = await fileHandle.createWritable();
              await writable.write(JSON.stringify(fullBackup, null, 2));
              await writable.close();
              
              // Extra delay for last file to ensure it completes
              if (i === backupMetadata.length - 1) {
                await new Promise(resolve => setTimeout(resolve, 500));
              }
            } else {
              // Download to default location
              const blob = new Blob([JSON.stringify(fullBackup, null, 2)], { type: 'application/json' });
              const url = URL.createObjectURL(blob);
              
              const link = document.createElement('a');
              link.href = url;
              link.download = filename;
              document.body.appendChild(link);
              link.click();
              document.body.removeChild(link);
              
              // Extra delay for last file
              if (i === backupMetadata.length - 1) {
                await new Promise(resolve => setTimeout(resolve, 500));
              }
              
              URL.revokeObjectURL(url);
              
              // Small delay between downloads to prevent browser from blocking
              await new Promise(resolve => setTimeout(resolve, 100));
            }
            
            successCount++;
            success = true;
            
          } catch (backupError) {
            retryCount++;
            console.error(`Failed to download backup ${i} (attempt ${retryCount}):`, backupError);
            
            if (retryCount >= maxRetries) {
              console.error(`Gave up on backup ${i} after ${maxRetries} attempts`);
              failCount++;
            } else {
              // Wait before retry
              await new Promise(resolve => setTimeout(resolve, 1000));
            }
          }
        }
      }
      
      const resultMessage = `✓ Saved ${successCount} new backup(s)${skippedCount > 0 ? `, skipped ${skippedCount} existing` : ''}${failCount > 0 ? `, ${failCount} failed` : ''}`;
      setProgressInfo({ show: true, current: backupMetadata.length, total: backupMetadata.length, message: resultMessage });
      
      setTimeout(() => {
        setProgressInfo({ show: false, current: 0, total: 0, message: '' });
      }, 5000);
      
    } catch (e) {
      setProgressInfo({ show: true, current: 0, total: 1, message: `✗ Error: ${e?.message || e}` });
      setTimeout(() => {
        setProgressInfo({ show: false, current: 0, total: 0, message: '' });
      }, 5000);
    } finally {
      setBackupsLoading(false);
    }
  }, []);

  // Upload and restore from local backup file
  const uploadAndRestoreBackup = useCallback(async () => {
    try {
      // Create file input element
      const fileInput = document.createElement('input');
      fileInput.type = 'file';
      fileInput.accept = '.json';
      fileInput.multiple = true; // Allow multiple file selection
      
      fileInput.onchange = async (e) => {
        const files = e.target.files;
        if (!files || files.length === 0) return;
        
        try {
          setBackupsLoading(true);
          setProgressInfo({ show: true, current: 0, total: files.length, message: 'Reading backup files...' });
          
          // Read all files
          const backupObjects = [];
          for (let i = 0; i < files.length; i++) {
            const file = files[i];
            setProgressInfo({ show: true, current: i + 1, total: files.length, message: `Reading file ${i + 1}/${files.length}...` });
            
            const fileText = await file.text();
            const parsedData = JSON.parse(fileText);
            
            // Check if it's a single backup object or wrapped in an array/structure
            if (parsedData.backups && Array.isArray(parsedData.backups)) {
              // Old format with backups array
              backupObjects.push(...parsedData.backups);
            } else if (parsedData.id && parsedData.backup_time && parsedData.data) {
              // Single backup object (new format)
              backupObjects.push(parsedData);
            } else {
              console.warn(`Skipping file ${file.name}: unrecognized format`);
            }
          }
          
          if (backupObjects.length === 0) {
            throw new Error('No valid backup objects found in selected file(s)');
          }
          
          setProgressInfo({ show: true, current: 0, total: 1, message: `Found ${backupObjects.length} backup(s). Select one to restore...` });
          
          // Show selection UI if multiple backups
          if (backupObjects.length > 1) {
            const selection = prompt(
              `Found ${backupObjects.length} backup(s).\n\n` +
              backupObjects.map((b, i) => 
                `[${i}] ${b.source_table === 'backups' ? 'System Snapshot' : (b.data_type || 'Unknown')} - ${new Date(b.backup_time).toLocaleString()} (${b.row_count || 0} rows)`
              ).join('\n') +
              '\n\nEnter the number of the backup to restore (or "cancel" to abort):'
            );
            
            if (!selection || selection.toLowerCase() === 'cancel') {
              setProgressInfo({ show: true, current: 0, total: 1, message: '✗ Restore cancelled' });
              setTimeout(() => {
                setProgressInfo({ show: false, current: 0, total: 0, message: '' });
              }, 2000);
              setBackupsLoading(false);
              return;
            }
            
            const index = parseInt(selection);
            if (isNaN(index) || index < 0 || index >= backupObjects.length) {
              throw new Error('Invalid selection');
            }
            
            const selectedBackup = backupObjects[index];
            await restoreSingleBackup(selectedBackup);
          } else if (backupObjects.length === 1) {
            await restoreSingleBackup(backupObjects[0]);
          }
          
        } catch (e) {
          setProgressInfo({ show: true, current: 0, total: 1, message: `✗ Error: ${e?.message || e}` });
          setTimeout(() => {
            setProgressInfo({ show: false, current: 0, total: 0, message: '' });
          }, 5000);
          setBackupsLoading(false);
        }
      };
      
      fileInput.click();
    } catch (e) {
      setProgressInfo({ show: true, current: 0, total: 1, message: `✗ Error: ${e?.message || e}` });
      setTimeout(() => {
        setProgressInfo({ show: false, current: 0, total: 0, message: '' });
      }, 5000);
    }
  }, []);

  // Helper function to restore a single backup object
  const restoreSingleBackup = async (backupObject) => {
    try {
      if (!backupObject.data) {
        throw new Error('Backup object is missing "data" field');
      }
      
      const backupType = backupObject.source_table === 'backups' ? 'System Snapshot' : 
                         (backupObject.data_type || 'Unknown Data');
      
      if (!confirm(
        `Restore this backup?\n\n` +
        `Type: ${backupType}\n` +
        `Timestamp: ${new Date(backupObject.backup_time).toLocaleString()}\n` +
        `Rows: ${backupObject.row_count || 0}\n\n` +
        `This will restore ${backupType === 'System Snapshot' ? 'the entire backups table to this exact state' : 'this data'}. Continue?`
      )) {
        setProgressInfo({ show: true, current: 0, total: 1, message: '✗ Restore cancelled' });
        setTimeout(() => {
          setProgressInfo({ show: false, current: 0, total: 0, message: '' });
        }, 2000);
        setBackupsLoading(false);
        return;
      }
      
            // For System Snapshots, directly restore to backups table without inserting into history first
            if (backupObject.source_table === 'backups') {
              setProgressInfo({ show: true, current: 1, total: 3, message: 'Preparing restore...' });
              
              if (!Array.isArray(backupObject.data)) {
                throw new Error('Invalid backup data format - expected array');
              }
              
              setProgressInfo({ show: true, current: 2, total: 3, message: `Restoring ${backupObject.row_count || 0} record(s) directly to backups table...` });
              
              // Truncate the backups table first
              const { error: truncateError } = await supabase
                .from('backups')
                .delete()
                .neq('id', '00000000-0000-0000-0000-000000000000'); // Delete all
              
              if (truncateError && !truncateError.message?.includes('No rows found')) {
                throw truncateError;
              }
              
              // Restore data ONE record at a time to avoid timeout (each record can have huge JSONB data)
              const totalRecords = backupObject.data.length;
              
              for (let i = 0; i < backupObject.data.length; i++) {
                const record = backupObject.data[i];
                
                setProgressInfo({ 
                  show: true, 
                  current: 2, 
                  total: 3, 
                  message: `Restoring record ${i + 1}/${totalRecords}...` 
                });
                
                // Insert one record at a time
                const { error: insertError } = await supabase
                  .from('backups')
                  .insert([record]);
                
                if (insertError) throw insertError;
                
                // Small delay between records to avoid overwhelming the database
                if (i < backupObject.data.length - 1) {
                  await new Promise(resolve => setTimeout(resolve, 100));
                }
              }
              
              setProgressInfo({ show: true, current: 3, total: 3, message: '✓ System Snapshot restored successfully!' });
      } else {
        setProgressInfo({ show: true, current: 1, total: 3, message: 'Inserting backup into history...' });
        
        // For other data types, use restore_from_backup_history
        const { data: insertedBackup, error: insertError } = await supabase
          .from('backup_history')
          .insert({
            source_table: backupObject.source_table || 'user_data',
            backup_time: backupObject.backup_time || new Date().toISOString(),
            row_count: backupObject.row_count || 0,
            checksum: backupObject.checksum || '',
            data: backupObject.data,
            user_id: backupObject.user_id || null,
            data_type: backupObject.data_type || null
          })
          .select()
          .single();
        
        if (insertError) throw insertError;
        
        setProgressInfo({ show: true, current: 2, total: 3, message: 'Restoring data...' });
        
        const { error: restoreError } = await supabase.rpc('restore_from_backup_history', {
          p_backup_id: insertedBackup.id,
          p_user_id: backupObject.user_id || null,
          p_data_type: backupObject.data_type,
          p_target_table: null,
          p_truncate: true
        });
        
        if (restoreError) throw restoreError;
        
        setProgressInfo({ show: true, current: 3, total: 3, message: '✓ Data restored successfully!' });
      }
      
      // Refresh the backup list
      const { data: refreshed } = await supabase
        .from('backup_history')
        .select('id, user_id, data_type, backup_time, row_count, checksum, source_table')
        .order('backup_time', { ascending: false })
        .limit(500);
      setBackups(Array.isArray(refreshed) ? refreshed : []);
      
      // Keep success message visible for 4 seconds
      setTimeout(() => {
        setProgressInfo({ show: false, current: 0, total: 0, message: '' });
      }, 4000);
      
    } catch (e) {
      throw e;
    } finally {
      setBackupsLoading(false);
    }
  };



  return (
    <div className="h-full" style={{ background: 'var(--cream)' }}>
      <div className="h-full flex flex-col">
        <div style={{ padding: 'var(--shell-pad-y) var(--shell-pad-x) 0' }}>
          <span className="eyebrow">Admin · Backup system</span>
          <h1 className="headline-lg" style={{ marginTop: 8 }}>
            Snapshots, on the <em>record</em>.
          </h1>
          <p style={{ color: 'var(--muted)', marginTop: 10, maxWidth: '52ch' }}>
            Capture, restore, and audit data backups with the same rigor
            you apply to a practice test.
          </p>
          <hr className="divider" />
        </div>
        <div className="flex-1 overflow-auto" style={{ padding: '0 var(--shell-pad-x) var(--shell-pad-y)' }}>
          {/* Progress Indicator */}
          {progressInfo.show && (
            <div className="fixed top-4 right-4 z-50 bg-white dark:bg-slate-800 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-700 p-6 min-w-[400px] max-w-md">
              <div className="flex items-start gap-4">
                <div className="w-12 h-12 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-xl flex items-center justify-center shadow-lg flex-shrink-0">
                  <RefreshCw className="w-6 h-6 text-white animate-spin" />
                </div>
                <div className="flex-1 min-w-0">
                  <h3 className="text-lg font-bold text-gray-900 dark:text-white mb-2">Processing...</h3>
                  <p className="text-sm text-gray-600 dark:text-gray-300 mb-4 break-words">{progressInfo.message}</p>
                  
                  {/* Progress Bar */}
                  <div className="relative">
                    <div className="flex items-center justify-between text-xs text-gray-500 dark:text-gray-400 mb-2">
                      <span>Progress</span>
                      <span className="font-semibold">{progressInfo.current} / {progressInfo.total}</span>
                    </div>
                    <div className="w-full bg-gray-200 dark:bg-slate-700 rounded-full h-3 overflow-hidden">
                      <div 
                        className="bg-gradient-to-r from-blue-500 to-indigo-600 h-full rounded-full transition-all duration-300 ease-out"
                        style={{ width: `${progressInfo.total > 0 ? (progressInfo.current / progressInfo.total) * 100 : 0}%` }}
                      />
                    </div>
                    <div className="flex items-center justify-between text-xs text-gray-500 dark:text-gray-400 mt-1">
                      <span>{progressInfo.total > 0 ? Math.round((progressInfo.current / progressInfo.total) * 100) : 0}%</span>
                      <span className="text-blue-600 dark:text-blue-400 font-medium">
                        {progressInfo.current === progressInfo.total && progressInfo.total > 0 ? 'Completing...' : 'In Progress'}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}
          
          {backupsError && (
            <div className="bg-red-50 border border-red-200 text-red-700 rounded-xl px-4 py-3 flex items-center gap-2 mb-8">
              <AlertCircle className="w-5 h-5" />
              <span>{backupsError}</span>
            </div>
          )}
          
          {/* Header Section */}
          <div className="mb-8">
            <div className="mb-4">
              <h1 className="text-2xl sm:text-3xl font-semibold text-slate-900 dark:text-white tracking-tight">Backup System</h1>
              <p className="text-slate-500 dark:text-slate-400 text-sm mt-1">Manage and monitor your data backups</p>
            </div>
            <p className="text-gray-600 dark:text-gray-400 text-sm max-w-3xl">
              This system automatically creates hourly snapshots of all user data and the global catalog. 
              Each backup preserves the complete state of your data, allowing you to restore to any point in time.
            </p>
          </div>

        {/* Quick Actions */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mb-8">
          {/* Create Backup */}
          <div className="bg-white dark:bg-slate-800 rounded-2xl p-6 border border-slate-200 dark:border-slate-700 hover:shadow-xl transition-all duration-300 group">
            <div className="flex items-center gap-4 mb-4">
              <div className="w-12 h-12 bg-gradient-to-br from-indigo-500 to-purple-600 rounded-xl flex items-center justify-center shadow-lg group-hover:scale-110 transition-transform duration-300">
                <Database className="w-6 h-6 text-white" />
              </div>
              <div>
                <h4 className="font-bold text-gray-900 dark:text-white text-lg">Create Backup</h4>
                <p className="text-sm text-gray-500 dark:text-gray-400">Full system snapshot</p>
              </div>
            </div>
            <p className="text-sm text-gray-600 dark:text-gray-300 mb-6 leading-relaxed">
              Creates a complete snapshot with all backup data. Use this when you need to restore your system.
            </p>
            <button 
              onClick={createRestorableBackup}
              className="w-full bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700 text-white py-3 px-4 rounded-xl text-sm font-semibold transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 shadow-lg hover:shadow-xl" 
              disabled={backupsLoading}
            >
              {backupsLoading ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  Creating...
                </>
              ) : (
                <>
                  <Database className="w-4 h-4" />
                  Create Backup
                </>
              )}
            </button>
          </div>

          {/* Download 24h System Snapshots */}
          <div className="bg-white dark:bg-slate-800 rounded-2xl p-6 border border-slate-200 dark:border-slate-700 hover:shadow-xl transition-all duration-300 group">
            <div className="flex items-center gap-4 mb-4">
              <div className="w-12 h-12 bg-gradient-to-br from-green-500 to-emerald-600 rounded-xl flex items-center justify-center shadow-lg group-hover:scale-110 transition-transform duration-300">
                <Download className="w-6 h-6 text-white" />
              </div>
              <div>
                <h4 className="font-bold text-gray-900 dark:text-white text-lg">Download 24h Snapshots</h4>
                <p className="text-sm text-gray-500 dark:text-gray-400">Export recent system backups</p>
              </div>
            </div>
            <p className="text-sm text-gray-600 dark:text-gray-300 mb-6 leading-relaxed">
              Download all System Snapshot backups from the past 24 hours. Each backup saves as a separate file directly to your chosen folder.
            </p>
            <button 
              onClick={downloadLast24HoursBackups}
              className="w-full bg-gradient-to-r from-green-600 to-emerald-600 hover:from-green-700 hover:to-emerald-700 text-white py-3 px-4 rounded-xl text-sm font-semibold transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 shadow-lg hover:shadow-xl" 
              disabled={backupsLoading}
            >
              {backupsLoading ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  Downloading...
                </>
              ) : (
                <>
                  <Download className="w-4 h-4" />
                  Download Snapshots
                </>
              )}
            </button>
          </div>

          {/* Upload & Restore */}
          <div className="bg-white dark:bg-slate-800 rounded-2xl p-6 border border-slate-200 dark:border-slate-700 hover:shadow-xl transition-all duration-300 group">
            <div className="flex items-center gap-4 mb-4">
              <div className="w-12 h-12 bg-gradient-to-br from-violet-500 to-fuchsia-600 rounded-xl flex items-center justify-center shadow-lg group-hover:scale-110 transition-transform duration-300">
                <Upload className="w-6 h-6 text-white" />
              </div>
              <div>
                <h4 className="font-bold text-gray-900 dark:text-white text-lg">Upload & Restore</h4>
                <p className="text-sm text-gray-500 dark:text-gray-400">Import local backup</p>
              </div>
            </div>
            <p className="text-sm text-gray-600 dark:text-gray-300 mb-6 leading-relaxed">
              Upload a backup file from your computer and restore it to your database.
            </p>
            <button 
              onClick={uploadAndRestoreBackup}
              className="w-full bg-gradient-to-r from-violet-600 to-fuchsia-600 hover:from-violet-700 hover:to-fuchsia-700 text-white py-3 px-4 rounded-xl text-sm font-semibold transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 shadow-lg hover:shadow-xl" 
              disabled={backupsLoading}
            >
              {backupsLoading ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  Uploading...
                </>
              ) : (
                <>
                  <Upload className="w-4 h-4" />
                  Upload
                </>
              )}
            </button>
          </div>

          {/* Cleanup Backups */}
          <div className="bg-white dark:bg-slate-800 rounded-2xl p-6 border border-slate-200 dark:border-slate-700 hover:shadow-xl transition-all duration-300 group">
            <div className="flex items-center gap-4 mb-4">
              <div className="w-12 h-12 bg-gradient-to-br from-amber-500 to-orange-600 rounded-xl flex items-center justify-center shadow-lg group-hover:scale-110 transition-transform duration-300">
                <Trash2 className="w-6 h-6 text-white" />
              </div>
              <div>
                <h4 className="font-bold text-gray-900 dark:text-white text-lg">Cleanup</h4>
                <p className="text-sm text-gray-500 dark:text-gray-400">Remove old backups</p>
              </div>
            </div>
            <p className="text-sm text-gray-600 dark:text-gray-300 mb-6 leading-relaxed">
              Removes old backup history entries while keeping recent backups. Helps manage storage efficiently.
            </p>
            <button 
              onClick={pruneBackups} 
              className="w-full bg-gradient-to-r from-amber-500 to-orange-600 hover:from-amber-600 hover:to-orange-700 text-white py-3 px-4 rounded-xl text-sm font-semibold transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 shadow-lg hover:shadow-xl" 
              disabled={backupsLoading}
            >
              {backupsLoading ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  Cleaning...
                </>
              ) : (
                <>
                  <Trash2 className="w-4 h-4" />
                  Cleanup
                </>
              )}
            </button>
          </div>

          {/* Rebuild Backups */}
          <div className="bg-white dark:bg-slate-800 rounded-2xl p-6 border border-slate-200 dark:border-slate-700 hover:shadow-xl transition-all duration-300 group">
            <div className="flex items-center gap-4 mb-4">
              <div className="w-12 h-12 bg-gradient-to-br from-blue-500 to-cyan-600 rounded-xl flex items-center justify-center shadow-lg group-hover:scale-110 transition-transform duration-300">
                <RefreshCw className="w-6 h-6 text-white" />
              </div>
              <div>
                <h4 className="font-bold text-gray-900 dark:text-white text-lg">Rebuild</h4>
                <p className="text-sm text-gray-500 dark:text-gray-400">Fresh snapshots</p>
              </div>
            </div>
            <p className="text-sm text-gray-600 dark:text-gray-300 mb-6 leading-relaxed">
              Creates fresh snapshots for all users and replaces the entire backups table.
            </p>
            <button 
              onClick={rebuildBackupsAllUsers}
              className="w-full bg-gradient-to-r from-blue-500 to-cyan-600 hover:from-blue-600 hover:to-cyan-700 text-white py-3 px-4 rounded-xl text-sm font-semibold transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 shadow-lg hover:shadow-xl" 
              disabled={backupsLoading}
            >
              {backupsLoading ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  Rebuilding...
                </>
              ) : (
                <>
                  <RefreshCw className="w-4 h-4" />
                  Rebuild
                </>
              )}
            </button>
          </div>
        </div>

        {/* Backup Statistics */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
          <div className="bg-white dark:bg-slate-800 rounded-2xl p-6 border border-slate-200 dark:border-slate-700 hover:shadow-lg transition-all duration-300">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-xl flex items-center justify-center shadow-lg">
                <History className="w-6 h-6 text-white" />
              </div>
              <div>
                <p className="text-sm text-gray-500 dark:text-gray-400 font-medium">Total Backups</p>
                <p className="text-2xl font-bold text-gray-900 dark:text-white">{backups.length}</p>
              </div>
            </div>
          </div>
          
          <div className="bg-white dark:bg-slate-800 rounded-2xl p-6 border border-slate-200 dark:border-slate-700 hover:shadow-lg transition-all duration-300">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 bg-gradient-to-br from-green-500 to-emerald-600 rounded-xl flex items-center justify-center shadow-lg">
                <Clock className="w-6 h-6 text-white" />
              </div>
              <div>
                <p className="text-sm text-gray-500 dark:text-gray-400 font-medium">Latest Backup</p>
                <p className="text-lg font-bold text-gray-900 dark:text-white">
                  {backups[0] ? new Date(backups[0].backup_time).toLocaleDateString() : 'None'}
                </p>
              </div>
            </div>
          </div>
          
          <div className="bg-white dark:bg-slate-800 rounded-2xl p-6 border border-slate-200 dark:border-slate-700 hover:shadow-lg transition-all duration-300">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 bg-gradient-to-br from-purple-500 to-pink-600 rounded-xl flex items-center justify-center shadow-lg">
                <Users className="w-6 h-6 text-white" />
              </div>
              <div>
                <p className="text-sm text-gray-500 dark:text-gray-400 font-medium">Data Types</p>
                <p className="text-2xl font-bold text-gray-900 dark:text-white">
                  {new Set(backups.map(b => b.data_type).filter(Boolean)).size}
                </p>
              </div>
            </div>
          </div>
          
          <div className="bg-white dark:bg-slate-800 rounded-2xl p-6 border border-slate-200 dark:border-slate-700 hover:shadow-lg transition-all duration-300">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 bg-gradient-to-br from-indigo-500 to-purple-600 rounded-xl flex items-center justify-center shadow-lg">
                <FileText className="w-6 h-6 text-white" />
              </div>
              <div>
                <p className="text-sm text-gray-500 dark:text-gray-400 font-medium">Total Rows</p>
                <p className="text-2xl font-bold text-gray-900 dark:text-white">
                  {backups.reduce((sum, b) => sum + (b.row_count || 0), 0).toLocaleString()}
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Backup History */}
        <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-xl border border-slate-200 dark:border-slate-700 overflow-hidden">
          <div className="p-6 border-b border-slate-200 dark:border-slate-700">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 bg-gradient-to-br from-slate-500 to-gray-600 rounded-xl flex items-center justify-center shadow-lg">
                <History className="w-6 h-6 text-white" />
              </div>
              <div>
                <h3 className="text-xl font-bold text-gray-900 dark:text-white">Backup History</h3>
                <p className="text-sm text-gray-500 dark:text-gray-400">
                  All backup snapshots with restore options
                </p>
              </div>
            </div>
          </div>
          
          <div className="max-h-[60vh] overflow-auto">
            {backups.length === 0 && !backupsLoading && (
              <div className="p-8 text-center">
                <div className="w-16 h-16 bg-gray-100 dark:bg-gray-700 rounded-full flex items-center justify-center mx-auto mb-4">
                  <Info className="w-8 h-8 text-gray-400" />
                </div>
                <h4 className="text-lg font-medium text-gray-900 dark:text-white mb-2">No Backups Yet</h4>
                <p className="text-gray-500 dark:text-gray-400 mb-4">
                  Create your first backup to start preserving your data history.
                </p>
                <button
                  onClick={async()=>{
                    try {
                      setBackupsLoading(true);
                      // snapshot_entire_backups_table (without _simple) is not in the cloud snapshot.
                      // Use the _simple variant which is confirmed present.
                      const { error } = await supabase.rpc('snapshot_entire_backups_table_simple');
                      if (error) throw error;
                      const { data: refreshed } = await supabase
                        .from('backup_history')
                        .select('id, user_id, data_type, backup_time, row_count, checksum, source_table')
                        .order('backup_time', { ascending: false })
                        .limit(500);
                      setBackups(Array.isArray(refreshed) ? refreshed : []);
                      alert('First backup created successfully');
                    } catch(e) {
                      alert(`Backup failed: ${e?.message || e}`);
                    } finally {
                      setBackupsLoading(false);
                    }
                  }}
                  className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors duration-200"
                >
                  Create First Backup
                </button>
              </div>
            )}
            
            {backups.map((backup, index) => (
              <div key={backup.id} className={`p-4 ${index !== backups.length - 1 ? 'border-b border-slate-200 dark:border-slate-700' : ''} hover:bg-slate-50 dark:hover:bg-slate-700/50 transition-all duration-300`}>
                <div className="space-y-4">
                  {/* Header with icon and title */}
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className={`w-10 h-10 rounded-lg flex items-center justify-center shadow-md ${
                        backup.source_table === 'backups' 
                          ? 'bg-gradient-to-br from-purple-500 to-pink-600' 
                          : backup.data_type === 'catalog_questions_table'
                          ? 'bg-gradient-to-br from-green-500 to-emerald-600'
                          : backup.data_type === 'user_questions'
                          ? 'bg-gradient-to-br from-blue-500 to-cyan-600'
                          : 'bg-gradient-to-br from-orange-500 to-red-600'
                      }`}>
                        {(() => {
                          if (backup.source_table === 'backups') {
                            return <Database className="w-5 h-5 text-white" />;
                          }
                          if (backup.data_type === 'catalog_questions_table') {
                            return <FileText className="w-5 h-5 text-white" />;
                          }
                          if (backup.data_type === 'user_questions') {
                            return <Users className="w-5 h-5 text-white" />;
                          }
                          return <Archive className="w-5 h-5 text-white" />;
                        })()}
                      </div>
                      <div>
                        <h4 className="text-base font-bold text-gray-900 dark:text-white">
                          {(() => {
                            if (backup.source_table === 'backups') {
                              return 'System Snapshot';
                            }
                            if (backup.data_type === 'catalog_questions_table') {
                              return 'Global Catalog';
                            }
                            if (backup.data_type === 'user_questions') {
                              return 'User Questions';
                            }
                            if (backup.data_type === 'sat_master_log_all_quizzes') {
                              return 'Quiz Results';
                            }
                            if (backup.data_type === 'sat_master_log_calendar_events') {
                              return 'Calendar Events';
                            }
                            if (backup.data_type === 'sat_master_log_question_answers') {
                              return 'Question Answers';
                            }
                            if (backup.data_type === 'sat_master_log_catalog_questions') {
                              return 'Catalog Logs';
                            }
                            if (backup.data_type) {
                              return backup.data_type.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase());
                            }
                            return 'System Snapshot';
                          })()}
                        </h4>
                        <p className="text-xs text-gray-500 dark:text-gray-400">
                          {new Date(backup.backup_time).toLocaleString('en-US', {
                            year: 'numeric',
                            month: 'short',
                            day: 'numeric',
                            hour: '2-digit',
                            minute: '2-digit'
                          })}
                        </p>
                      </div>
                    </div>
                    
                    <div className="flex items-center gap-3">
                      {backup.source_table === 'backups' ? (
                        <button
                          onClick={async()=>{
                            if (!confirm('This will restore the entire backups table to this exact state. Continue?')) return;
                            try {
                              setBackupsLoading(true);
                              const { error } = await supabase.rpc('restore_entire_backups_table', { 
                                p_history_id: backup.id, 
                                p_truncate: true 
                              });
                              if (error) throw error;
                              alert('Backups table restored successfully');
                            } catch(e) {
                              alert(`Restore failed: ${e?.message || e}`);
                            } finally {
                              setBackupsLoading(false);
                            }
                          }}
                          className="px-4 py-2.5 bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-700 hover:to-pink-700 text-white rounded-xl text-sm font-semibold transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2 shadow-lg hover:shadow-xl"
                          disabled={backupsLoading}
                        >
                          {backupsLoading ? (
                            <>
                              <RefreshCw className="w-4 h-4 animate-spin" />
                              Restoring...
                            </>
                          ) : (
                            <>
                              <Upload className="w-4 h-4" />
                              Restore System
                            </>
                          )}
                        </button>
                      ) : (
                        <button
                          onClick={() => restoreFromBackup(backup)}
                          className="px-4 py-2.5 bg-gradient-to-r from-blue-600 to-cyan-600 hover:from-blue-700 hover:to-cyan-700 text-white rounded-xl text-sm font-semibold transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2 shadow-lg hover:shadow-xl"
                          disabled={backupsLoading}
                        >
                          {backupsLoading ? (
                            <>
                              <RefreshCw className="w-4 h-4 animate-spin" />
                              Restoring...
                            </>
                          ) : (
                            <>
                              <Upload className="w-4 h-4" />
                              Restore Data
                            </>
                          )}
                        </button>
                      )}
                      
                      <button
                        onClick={async()=>{
                          if (!confirm('Are you sure you want to delete this backup? This action cannot be undone.')) return;
                          try {
                            setBackupsLoading(true);
                            const { error } = await supabase.rpc('delete_backup_from_history', { 
                              p_backup_id: backup.id
                            });
                            if (error) throw error;
                            // Refresh the backup list
                            const { data: refreshed } = await supabase
                              .from('backup_history')
                              .select('id, user_id, data_type, backup_time, row_count, checksum, source_table')
                              .order('backup_time', { ascending: false })
                              .limit(500);
                            setBackups(Array.isArray(refreshed) ? refreshed : []);
                            alert('Backup deleted successfully');
                          } catch(e) {
                            alert(`Delete failed: ${e?.message || e}`);
                          } finally {
                            setBackupsLoading(false);
                          }
                        }}
                        className="p-2.5 bg-gradient-to-r from-red-500 to-pink-600 hover:from-red-600 hover:to-pink-700 text-white rounded-xl text-sm font-semibold transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-1 shadow-lg hover:shadow-xl"
                        disabled={backupsLoading}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {/* Detailed Information Grid */}
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
                    <div className="bg-slate-50 dark:bg-slate-700 rounded-lg p-3 border border-slate-200 dark:border-slate-600">
                      <div className="flex items-center gap-2 mb-1">
                        <Database className="w-3 h-3 text-slate-500" />
                        <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wide">Source</span>
                      </div>
                      <p className="text-xs font-bold text-slate-900 dark:text-white">
                        {backup.source_table || 'backups'}
                      </p>
                    </div>

                    <div className="bg-slate-50 dark:bg-slate-700 rounded-lg p-3 border border-slate-200 dark:border-slate-600">
                      <div className="flex items-center gap-2 mb-1">
                        <Users className="w-3 h-3 text-slate-500" />
                        <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wide">User</span>
                      </div>
                      <p className="text-xs font-bold text-slate-900 dark:text-white">
                        {backup.user_id ? (
                          <span className="font-mono text-xs bg-slate-200 dark:bg-slate-600 px-1.5 py-0.5 rounded">
                            {backup.user_id.slice(0, 8)}...
                          </span>
                        ) : (
                          <span className="text-slate-500">System-wide</span>
                        )}
                      </p>
                    </div>

                    <div className="bg-slate-50 dark:bg-slate-700 rounded-lg p-3 border border-slate-200 dark:border-slate-600">
                      <div className="flex items-center gap-2 mb-1">
                        <FileText className="w-3 h-3 text-slate-500" />
                        <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wide">Rows</span>
                      </div>
                      <p className="text-xs font-bold text-slate-900 dark:text-white">
                        {backup.row_count?.toLocaleString() || '0'}
                      </p>
                    </div>

                    <div className="bg-slate-50 dark:bg-slate-700 rounded-lg p-3 border border-slate-200 dark:border-slate-600">
                      <div className="flex items-center gap-2 mb-1">
                        <Shield className="w-3 h-3 text-slate-500" />
                        <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wide">Checksum</span>
                      </div>
                      <p className="text-xs font-bold text-slate-900 dark:text-white font-mono">
                        {String(backup.checksum).slice(0, 12)}...
                      </p>
                    </div>
                  </div>

                  {/* Additional Metadata */}
                  <div className="bg-slate-50 dark:bg-slate-700 rounded-lg p-3 border border-slate-200 dark:border-slate-600">
                    <div className="flex items-center justify-between text-xs">
                      <div className="flex items-center gap-4">
                        <span className="text-slate-500 dark:text-slate-400">
                          <span className="font-semibold">ID:</span> {backup.id}
                        </span>
                        <span className="text-slate-500 dark:text-slate-400">
                          <span className="font-semibold">Age:</span> {(() => {
                            const age = Date.now() - new Date(backup.backup_time).getTime();
                            const hours = Math.floor(age / (1000 * 60 * 60));
                            const days = Math.floor(hours / 24);
                            if (days > 0) return `${days}d ago`;
                            if (hours > 0) return `${hours}h ago`;
                            return '<1h ago';
                          })()}
                        </span>
                        <span className="text-slate-500 dark:text-slate-400">
                          <span className="font-semibold">Type:</span> {backup.source_table === 'backups' ? 'System' : 'Data'}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
    </div>
  );
};

export default BackupPage;
