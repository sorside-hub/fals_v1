import React, { useState, useEffect, useMemo, useRef } from 'react';
import { TabType, SongDraft, ProjectType, SongStatus } from './types';
import { BottomNav, TopNavbar } from './components/BottomNav';
import { LyricListView } from './components/lyrics/LyricListView';
import { LyricEditor } from './components/LyricEditor';
import { ConceptEditor } from './components/lyrics/ConceptEditor';
import { AlbumProjectView } from './components/lyrics/AlbumProjectView';
import { BankBar } from './components/BankBar';
import { LabView } from './components/lab/LabView';
import { OfflineIndicator } from './components/OfflineIndicator';
import { HiddenSettingsView } from './components/settings/HiddenSettingsView';
import { useSongs } from './hooks/useSongs';
import { useBarBank } from './hooks/useBarBank';
import { useAppNavigation } from './hooks/useAppNavigation';
import { useVirtualKeyboard } from './hooks/useVirtualKeyboard';
import { FloatingBackingTrackWidget } from './components/common/FloatingBackingTrackWidget';
import { getLabSessionState, updateLabSessionState } from './utils/labSessionState';

export default function App() {
  // Native History, Hash Routing, and Scroll Retention Engine
  const { route, navigate, goBack } = useAppNavigation();

  // Centralized Virtual Keyboard Hook for Mobile Ergonomics
  const { isKeyboardVisible } = useVirtualKeyboard();

  // Modular state management with custom hooks
  const {
    songs,
    currentSong,
    currentSongId,
    currentParentAlbum,
    findSong,
    updateSong,
    createProject,
    deleteSong,
    selectSong,
    addTrackToProject,
    deleteTrackFromProject,
    moveSingleToAlbum,
    convertTrackToSingle,
    addVersion,
    setFinalVersion,
    switchVersion,
    renameVersion,
    deleteVersion,
    addAudioMemo,
    renameAudioMemo,
    deleteAudioMemo,
    cleanupSong,
  } = useSongs();

  const {
    barItems,
    addBar,
    updateBar,
    deleteBar,
    cleanupBar,
  } = useBarBank();

  // Modal and insertion states
  const [insertedBarText, setInsertedBarText] = useState<string | null>(null);
  const [lastActiveSongId, setLastActiveSongId] = useState<string | null>(currentSongId);
  const [lastLyricSubView, setLastLyricSubView] = useState<'list' | 'editor'>('list');
  const [lastActiveBarId, setLastActiveBarId] = useState<string | null>(null);
  const [lastBankSubView, setLastBankSubView] = useState<'list' | 'editor'>('list');
  const [lastLabHash, setLastLabHash] = useState<string>(() => {
    const sess = getLabSessionState();
    if (sess.activeFeature === 'progressions' && sess.progSubView === 'editor') {
      return sess.progLoadedId
        ? `#lab/progressions/editor/${encodeURIComponent(sess.progLoadedId)}`
        : '#lab/progressions/editor';
    }
    return `#lab/${sess.activeFeature || 'chords'}`;
  });

  // Route transition auto-cleanup for empty drafts
  const prevRouteRef = useRef(route);
  useEffect(() => {
    const prev = prevRouteRef.current;
    if (prev.rawHash !== route.rawHash) {
      if (prev.tab === 'lyrics' && prev.id && route.id !== prev.id) {
        cleanupSong(prev.id);
      }
      if (prev.tab === 'bank' && prev.id && route.id !== prev.id) {
        cleanupBar(prev.id);
      }
      prevRouteRef.current = route;
    }
  }, [route, cleanupSong, cleanupBar]);

  // Track active subView and sync current song/bar when navigating in tabs
  useEffect(() => {
    if (route.tab === 'lyrics') {
      if (route.subView === 'editor' || route.subView === 'concept') {
        setLastLyricSubView('editor');
        if (route.id) {
          setLastActiveSongId(route.id);
          const found = findSong(route.id);
          if (found && found.song.id !== currentSongId) {
            selectSong(found.song, found.parentAlbum);
          }
        }
      } else {
        setLastLyricSubView('list');
      }
    } else if (route.tab === 'bank') {
      if (route.subView === 'editor') {
        setLastBankSubView('editor');
        if (route.id) {
          setLastActiveBarId(route.id);
        }
      } else {
        setLastBankSubView('list');
      }
    } else if (route.tab === 'lab') {
      if (route.labFeature) {
        setLastLabHash(route.rawHash);
        updateLabSessionState({
          activeFeature: route.labFeature,
          ...(route.labFeature === 'progressions'
            ? { progSubView: route.subView === 'editor' ? 'editor' : 'list' }
            : {}),
        });
      } else {
        navigate(lastLabHash, true, true);
      }
    }
  }, [route, findSong, currentSongId, selectSong, navigate, lastLabHash]);

  // Handle PWA Long-Press App Shortcuts (+ Lirik Single, + Amunisi)
  useEffect(() => {
    if (route.action === 'new-single') {
      const created = createProject('single', '');
      if (created) {
        selectSong(created);
        setLastActiveSongId(created.id);
        setLastLyricSubView('editor');
        navigate(`#lyrics/editor/${created.id}`, false, true);
      }
    } else if (route.action === 'new-bar') {
      const created = addBar({
        text: '',
        meaning: '',
        category: 'diksi',
        rhymeScheme: 'Free',
        syllableCount: 0,
        tags: [],
        createdAt: Date.now(),
      });
      if (created) {
        setLastActiveBarId(created.id);
        setLastBankSubView('editor');
        navigate(`#bank/editor/${created.id}`, false, true);
      }
    }
  }, [route.action, createProject, selectSong, navigate, addBar]);

  // Tab switching via hash router
  const handleSelectTab = (tab: TabType) => {
    if (tab === 'lyrics') {
      if (route.tab === 'lyrics') {
        // If currently ALREADY in lyrics tab and on editor/concept/album: clicking lyrics tab toggles back to list view
        if (route.subView === 'editor' || route.subView === 'concept' || route.subView === 'album') {
          setLastLyricSubView('list');
          navigate('#lyrics');
        } else {
          // Already on list view
          navigate('#lyrics');
        }
      } else {
        // Switching from ANOTHER tab (learn/bank/tools) back to lyrics tab:
        if (lastLyricSubView === 'editor') {
          const activeSongId = lastActiveSongId || currentSongId;
          const found = activeSongId ? findSong(activeSongId) : null;
          if (found) {
            navigate(`#lyrics/editor/${activeSongId}`);
          } else {
            navigate('#lyrics');
          }
        } else {
          navigate('#lyrics');
        }
      }
    } else if (tab === 'lab') {
      if (route.tab === 'lab') {
        if (route.labFeature === 'progressions' && route.subView === 'editor') {
          navigate('#lab/progressions');
        } else {
          navigate(lastLabHash);
        }
      } else {
        navigate(lastLabHash);
      }
    } else if (tab === 'bank') {
      if (route.tab === 'bank') {
        // If currently ALREADY in bank tab and in editor: clicking bank tab toggles back to list view
        if (route.subView === 'editor') {
          setLastBankSubView('list');
          navigate('#bank');
        } else {
          navigate('#bank');
        }
      } else {
        // Switching from ANOTHER tab back to bank:
        if (lastBankSubView === 'editor') {
          const activeBarId = lastActiveBarId;
          const found = activeBarId && activeBarId !== 'new' ? barItems.find(b => b.id === activeBarId) : null;
          if (found) {
            navigate(`#bank/editor/${activeBarId}`);
          } else if (activeBarId === 'new') {
            navigate('#bank/editor/new');
          } else {
            navigate('#bank');
          }
        } else {
          navigate('#bank');
        }
      }
    }
  };

  // Lyric navigation
  const handleSelectSongFromList = (song: SongDraft) => {
    if (song.projectType === 'ep' || song.projectType === 'album') {
      navigate(`#lyrics/album/${song.id}`);
    } else {
      selectSong(song);
      setLastActiveSongId(song.id);
      setLastLyricSubView('editor');
      navigate(`#lyrics/editor/${song.id}`);
    }
  };

  const handleCreateProject = (
    type: ProjectType,
    title: string,
    options?: {
      key?: string;
      concept?: string;
      trackCount?: number;
      status?: SongStatus;
    }
  ) => {
    const created = createProject(type, title, options);
    if (created) {
      if (created.projectType === 'ep' || created.projectType === 'album') {
        navigate(`#lyrics/album/${created.id}`);
      } else {
        selectSong(created);
        setLastActiveSongId(created.id);
        setLastLyricSubView('editor');
        navigate(`#lyrics/editor/${created.id}`);
      }
    }
  };

  // Send bar directly to active lyric editor
  const handleSendToLyric = (text: string) => {
    setInsertedBarText(text);
    setLastLyricSubView('editor');
    navigate(`#lyrics/editor/${currentSong.id}`);
  };

  // Available EP and Album projects for moving singles
  const albumProjects = useMemo(() => {
    return songs.filter(s => s.projectType === 'ep' || s.projectType === 'album');
  }, [songs]);

  const handleMoveSingleToAlbum = (singleId: string, targetAlbumId: string) => {
    const result = moveSingleToAlbum(singleId, targetAlbumId);
    if (result.movedTrack && result.targetAlbum) {
      selectSong(result.movedTrack, result.targetAlbum);
      setLastActiveSongId(result.movedTrack.id);
      setLastLyricSubView('editor');
      navigate(`#lyrics/editor/${result.movedTrack.id}`);
    }
  };

  const handleCreateAlbumAndMove = (title: string, type: ProjectType) => {
    const created = createProject(type, title, { trackCount: 0 });
    if (created) {
      handleMoveSingleToAlbum(currentSong.id, created.id);
    }
  };

  const handleConvertTrackToSingle = (trackId: string, parentAlbumId: string) => {
    const converted = convertTrackToSingle(trackId, parentAlbumId);
    if (converted) {
      selectSong(converted);
      setLastActiveSongId(converted.id);
      if (isAlbumOpen) {
        // Track list in album view automatically reflects the removal
      } else {
        setLastLyricSubView('editor');
        navigate(`#lyrics/editor/${converted.id}`);
      }
    }
  };

  const isSettingsOpen = route.subView === 'settings';
  const isLyricEditorOpen = route.tab === 'lyrics' && route.subView === 'editor';
  const isLyricConceptOpen = route.tab === 'lyrics' && route.subView === 'concept';
  const isAlbumOpen = route.tab === 'lyrics' && route.subView === 'album';
  const isBarEditorOpen = route.tab === 'bank' && route.subView === 'editor';
  const isFullScreenEditor = isLyricEditorOpen || isLyricConceptOpen || isBarEditorOpen || isSettingsOpen;

  // Active album project if in album subView
  const currentAlbumProject = isAlbumOpen ? songs.find(s => s.id === route.id) : null;

  // Hide bottom navbar on mobile when keyboard is open in editors
  const shouldHideBottomNavOnMobile = isFullScreenEditor && isKeyboardVisible;

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF9F5] text-[#1C1917] selection:bg-[#EAE8DF]">
      {/* Offline Status Toast */}
      <OfflineIndicator />

      {/* Persistent Desktop Top Navigation */}
      <TopNavbar
        currentTab={route.tab}
        onSelectTab={handleSelectTab}
        bankBarCount={barItems.length}
      />

      {/* Main Responsive Content Workspace */}
      <main
        className={`flex-1 w-full pb-16 md:pb-8 ${
          isSettingsOpen
            ? 'px-3 sm:px-5 lg:px-8 xl:px-10 pt-3 sm:pt-5'
            : isLyricEditorOpen || isLyricConceptOpen || isAlbumOpen
            ? 'px-0 sm:px-5 lg:px-8 xl:px-10 pt-1 sm:pt-3'
            : isBarEditorOpen
            ? 'px-3 sm:px-5 lg:px-8 xl:px-10 pt-2 sm:pt-3'
            : 'px-3 sm:px-5 lg:px-8 xl:px-10 pt-3 sm:pt-5'
        }`}
      >
        {/* Hidden Settings & Supabase SQL Setup View */}
        {isSettingsOpen ? (
          <HiddenSettingsView onBack={() => goBack('#lyrics')} />
        ) : (
          <>
            {/* Tab Lirik: Multi-View (List View ➔ Album View ➔ Full Bleed Canvas Editor / Concept Editor) */}
            {route.tab === 'lyrics' && (
              <div className="animate-fade-in w-full">
                {isLyricConceptOpen ? (
              <ConceptEditor
                currentSong={currentSong}
                onUpdateSong={updateSong}
                onBack={() => {
                  const fallback = currentParentAlbum
                    ? `#lyrics/album/${currentParentAlbum.id}`
                    : `#lyrics/editor/${currentSong.id}`;
                  goBack(
                    fallback,
                    (prev) => prev.startsWith('#lyrics/editor/') || prev.startsWith('#lyrics/album/')
                  );
                }}
              />
            ) : isLyricEditorOpen ? (
              <LyricEditor
                currentSong={currentSong}
                parentAlbum={currentParentAlbum}
                albumProjects={albumProjects}
                onUpdateSong={updateSong}
                barItems={barItems}
                onOpenConceptEditor={() => navigate(`#lyrics/concept/${currentSong.id}`)}
                onAddVersion={(dup) => addVersion(currentSong.id, dup)}
                onSetFinalVersion={(vId) => setFinalVersion(currentSong.id, vId)}
                onSwitchVersion={(vId) => switchVersion(currentSong.id, vId)}
                onRenameVersion={(vId, name) => renameVersion(currentSong.id, vId, name)}
                onDeleteVersion={(vId) => deleteVersion(currentSong.id, vId)}
                onAddAudioMemo={(name, duration, blob) => {
                  const newMemo = {
                    id: `audio-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
                    name,
                    duration,
                    createdAt: Date.now(),
                  };
                  addAudioMemo(currentSong.id, newMemo, blob);
                }}
                onRenameAudioMemo={(memoId, name) => renameAudioMemo(currentSong.id, memoId, name)}
                onDeleteAudioMemo={(memoId) => deleteAudioMemo(currentSong.id, memoId)}
                onMoveSingleToAlbum={handleMoveSingleToAlbum}
                onConvertTrackToSingle={handleConvertTrackToSingle}
                onCreateAlbumAndMove={handleCreateAlbumAndMove}
                insertedBarText={insertedBarText}
                onClearInsertedBar={() => setInsertedBarText(null)}
                onBack={() => {
                  const target = currentParentAlbum
                    ? `#lyrics/album/${currentParentAlbum.id}`
                    : '#lyrics';
                  goBack(target, (prev) => prev === target);
                }}
              />
            ) : isAlbumOpen && currentAlbumProject ? (
              <AlbumProjectView
                project={currentAlbumProject}
                onBackToStudio={() => goBack('#lyrics', (prev) => prev === '#lyrics')}
                onOpenConceptEditor={() => {
                  selectSong(currentAlbumProject);
                  navigate(`#lyrics/concept/${currentAlbumProject.id}`);
                }}
                onSelectTrack={(track) => {
                  selectSong(track, currentAlbumProject);
                  setLastActiveSongId(track.id);
                  setLastLyricSubView('editor');
                  navigate(`#lyrics/editor/${track.id}`);
                }}
                onAddTrack={addTrackToProject}
                onDeleteTrack={deleteTrackFromProject}
                onConvertTrackToSingle={handleConvertTrackToSingle}
                onUpdateProject={updateSong}
              />
            ) : (
              <div className="w-full">
                <LyricListView
                  songs={songs}
                  onSelectSong={handleSelectSongFromList}
                  onCreateProject={handleCreateProject}
                  onDeleteSong={deleteSong}
                />
              </div>
            )}
          </div>
        )}

        {/* Tab Lab: Kamus Akor, Skala, Progresi */}
        {route.tab === 'lab' && (
          <div className="animate-fade-in w-full">
            <LabView
              activeFeature={route.labFeature || getLabSessionState().activeFeature || 'chords'}
              progressionSubView={
                route.labFeature === 'progressions' && route.subView === 'editor' ? 'editor' : 'list'
              }
              progressionId={
                route.labFeature === 'progressions' && route.subView === 'editor' ? route.id : null
              }
              onSelectFeature={(feat) => navigate(`#lab/${feat}`)}
              onOpenProgressionEditor={(progId) =>
                navigate(
                  progId
                    ? `#lab/progressions/editor/${encodeURIComponent(progId)}`
                    : '#lab/progressions/editor'
                )
              }
              onBackFromProgressionEditor={() =>
                goBack('#lab/progressions', (prev) => prev === '#lab/progressions')
              }
              onBackFromJamming={() =>
                goBack('#lab/progressions', (prev) => prev.startsWith('#lab/progressions'))
              }
            />
          </div>
        )}

        {/* Tab Bank Bar: Two-Step (List View ➔ Full Bleed Bar Editor) */}
        {route.tab === 'bank' && (
          <div className="animate-fade-in w-full">
            <BankBar
              barItems={barItems}
              onAddBar={addBar}
              onUpdateBar={updateBar}
              onDeleteBar={deleteBar}
              onSendToLyric={handleSendToLyric}
              isEditorActive={isBarEditorOpen}
              activeBarId={route.id}
              onNavigateToEditor={(barId) => {
                setLastActiveBarId(barId);
                setLastBankSubView('editor');
                navigate(`#bank/editor/${barId}`);
              }}
              onBackFromEditor={() => {
                setLastBankSubView('list');
                goBack('#bank', (prev) => prev === '#bank');
              }}
            />
          </div>
        )}
          </>
        )}
      </main>

      {/* Persistent Mobile Bottom Navigation (Auto-hidden on mobile when keyboard is open in editors) */}
      <div className={shouldHideBottomNavOnMobile ? 'hidden' : 'block md:hidden'}>
        <BottomNav
          currentTab={route.tab}
          onSelectTab={handleSelectTab}
          bankBarCount={barItems.length}
        />
      </div>

      {/* Global Floating Backing Track Player & Setup Widget (hidden inside Progresi Editor & Jamming) */}
      {!(
        route.tab === 'lab' &&
        ((route.labFeature === 'progressions' && route.subView === 'editor') ||
          route.labFeature === 'jamming')
      ) && <FloatingBackingTrackWidget />}
    </div>
  );
}
