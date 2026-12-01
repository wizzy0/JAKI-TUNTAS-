import { useEffect, useMemo, useRef, useState } from 'react';
import { AppHeader } from './components/AppHeader';
import { BottomNav } from './components/BottomNav';
import { Screen1Home } from './components/screens/Screen1Home';
import { Screen2CategoryLocation } from './components/screens/Screen2CategoryLocation';
import { Screen3PhotoNotes } from './components/screens/Screen3PhotoNotes';
import { Screen4Tracker } from './components/screens/Screen4Tracker';
import { Screen5OfficerTasks } from './components/screens/Screen5OfficerTasks';
import { Screen6OfficerProof } from './components/screens/Screen6OfficerProof';
import { Screen7MayorDashboard } from './components/screens/Screen7MayorDashboard';
import {
  INITIAL_NEARBY_REPORTS,
  NearbyReport,
  OfficerTask,
  ReportCategory,
  ScreenNumber,
} from './types';

export default function App() {
  const [currentScreen, setCurrentScreen] = useState<ScreenNumber>(1);
  const [selectedCategory, setSelectedCategory] = useState<ReportCategory | null>(null);
  const [reportDescription, setReportDescription] = useState('');
  const [citizenPhotoAttached, setCitizenPhotoAttached] = useState(false);
  const [consentChecked, setConsentChecked] = useState(false);
  const [trackerLocation, setTrackerLocation] = useState(
    'Jl. M.H. Thamrin, Kelurahan Menteng'
  );
  const [viewingNearbyCompleted, setViewingNearbyCompleted] = useState(false);
  const [selectedTaskId, setSelectedTaskId] = useState<string>('task-1');
  const [officerPhotoByTask, setOfficerPhotoByTask] = useState<Record<string, boolean>>({});
  const [completedTaskIds, setCompletedTaskIds] = useState<string[]>([]);

  const mainRef = useRef<HTMLElement>(null);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    mainRef.current?.scrollTo({ top: 0 });
  }, [currentScreen]);

  const isMainTicketCompleted = completedTaskIds.length > 0;
  const activeCategory: ReportCategory = selectedCategory ?? 'Banjir atau genangan';

  const nearbyReports: NearbyReport[] = useMemo(() => {
    return INITIAL_NEARBY_REPORTS.map((item) => {
      if (item.id === 'cikini') {
        return {
          ...item,
          status: isMainTicketCompleted ? 'selesai' : 'dikerjakan',
        };
      }
      return item;
    });
  }, [isMainTicketCompleted]);

  const officerTasks: OfficerTask[] = useMemo(() => {
    const firstTaskTitle =
      activeCategory === 'Banjir atau genangan' ? 'Genangan' : activeCategory;

    return [
      {
        id: 'task-1',
        ticketNumber: 'JKT-PST-0482',
        title: firstTaskTitle,
        category: activeCategory,
        location: trackerLocation,
        slaLabel: 'Sisa 2 hari',
        severity: 'amber',
        isMainCitizenTicket: true,
      },
      {
        id: 'task-2',
        ticketNumber: 'JKT-PST-0479',
        title: 'Sampah menumpuk',
        category: 'Sampah menumpuk',
        location: 'Jl. Surabaya, Kelurahan Menteng',
        slaLabel: 'Sisa 5 jam',
        severity: 'amber',
      },
      {
        id: 'task-3',
        ticketNumber: 'JKT-PST-0465',
        title: 'Lampu jalan mati',
        category: 'Lampu jalan mati',
        location: 'Jl. Teuku Umar, Kelurahan Menteng',
        slaLabel: 'Terlambat 1 hari',
        severity: 'danger',
      },
    ];
  }, [activeCategory, trackerLocation]);

  const selectedTask =
    officerTasks.find((t) => t.id === selectedTaskId) ?? officerTasks[0];

  const handleResetDemo = () => {
    setCurrentScreen(1);
    setSelectedCategory(null);
    setReportDescription('');
    setCitizenPhotoAttached(false);
    setConsentChecked(false);
    setTrackerLocation('Jl. M.H. Thamrin, Kelurahan Menteng');
    setViewingNearbyCompleted(false);
    setSelectedTaskId('task-1');
    setOfficerPhotoByTask({});
    setCompletedTaskIds([]);
  };

  const handleSelectNearbyReport = (report: NearbyReport) => {
    if (report.id === 'kebon-sirih') {
      setViewingNearbyCompleted(true);
    } else {
      setViewingNearbyCompleted(false);
      setSelectedCategory(report.category);
      setTrackerLocation(report.location);
    }
    setCurrentScreen(4);
  };

  const handleStartReport = () => {
    setViewingNearbyCompleted(false);
    setTrackerLocation('Jl. M.H. Thamrin, Kelurahan Menteng');
    setCurrentScreen(2);
  };

  const handleSubmitReport = () => {
    setViewingNearbyCompleted(false);
    setTrackerLocation('Jl. M.H. Thamrin, Kelurahan Menteng');
    setCurrentScreen(4);
  };

  const handleSelectTask = (taskId: string) => {
    setSelectedTaskId(taskId);
    setCurrentScreen(6);
  };

  const handleToggleProofPhoto = () => {
    setOfficerPhotoByTask((prev) => ({
      ...prev,
      [selectedTask.id]: !prev[selectedTask.id],
    }));
  };

  const handleVerifyAndComplete = () => {
    setCompletedTaskIds((prev) =>
      prev.includes(selectedTask.id) ? prev : [...prev, selectedTask.id]
    );
  };

  const handleBottomNavNavigate = (screen: ScreenNumber) => {
    if (screen === 4) {
      setViewingNearbyCompleted(false);
    }
    setCurrentScreen(screen);
  };

  return (
    <div className="min-h-dvh w-full bg-[var(--bg-desktop)] flex justify-center">
      <div className="flex min-h-dvh w-full max-w-[440px] flex-col bg-[var(--bg-app)] text-[var(--text-primary)] sm:my-0 sm:border-x sm:border-[var(--border-hairline)] sm:shadow-sm">
        <AppHeader currentScreen={currentScreen} onResetDemo={handleResetDemo} />

        <main
          ref={mainRef}
          className="flex-1 px-4 py-5"
          aria-label="Konten utama aplikasi"
        >
          <div key={currentScreen} className="screen-transition">
            {currentScreen === 1 && (
              <Screen1Home
                nearbyReports={nearbyReports}
                onStartReport={handleStartReport}
                onSelectNearbyReport={handleSelectNearbyReport}
              />
            )}

            {currentScreen === 2 && (
              <Screen2CategoryLocation
                selectedCategory={selectedCategory}
                onSelectCategory={setSelectedCategory}
                onBack={() => setCurrentScreen(1)}
                onNext={() => setCurrentScreen(3)}
              />
            )}

            {currentScreen === 3 && (
              <Screen3PhotoNotes
                selectedCategory={selectedCategory}
                photoAttached={citizenPhotoAttached}
                description={reportDescription}
                consentChecked={consentChecked}
                onTogglePhoto={() => setCitizenPhotoAttached((prev) => !prev)}
                onChangeDescription={setReportDescription}
                onToggleConsent={() => setConsentChecked((prev) => !prev)}
                onBack={() => setCurrentScreen(2)}
                onSubmit={handleSubmitReport}
              />
            )}

            {currentScreen === 4 && (
              <Screen4Tracker
                ticketNumber={
                  viewingNearbyCompleted ? 'JKT-PST-0474' : 'JKT-PST-0482'
                }
                category={viewingNearbyCompleted ? 'Parkir liar' : activeCategory}
                location={
                  viewingNearbyCompleted
                    ? 'Jl. Kebon Sirih, Kelurahan Menteng'
                    : trackerLocation
                }
                description={reportDescription}
                photoAttached={citizenPhotoAttached}
                isCompleted={
                  viewingNearbyCompleted ? true : isMainTicketCompleted
                }
                isViewingCompletedNearby={viewingNearbyCompleted}
                onBackToMainTicket={() => setViewingNearbyCompleted(false)}
                onGoToOfficerView={() => setCurrentScreen(5)}
              />
            )}

            {currentScreen === 5 && (
              <Screen5OfficerTasks
                tasks={officerTasks}
                completedTaskIds={completedTaskIds}
                onSelectTask={handleSelectTask}
              />
            )}

            {currentScreen === 6 && (
              <Screen6OfficerProof
                task={selectedTask}
                proofPhotoAttached={Boolean(officerPhotoByTask[selectedTask.id])}
                isVerified={completedTaskIds.includes(selectedTask.id)}
                onToggleProofPhoto={handleToggleProofPhoto}
                onVerifyAndComplete={handleVerifyAndComplete}
                onBack={() => setCurrentScreen(5)}
                onGoToMayorDashboard={() => setCurrentScreen(7)}
              />
            )}

            {currentScreen === 7 && <Screen7MayorDashboard />}
          </div>
        </main>

        <BottomNav
          currentScreen={currentScreen}
          onNavigate={handleBottomNavNavigate}
        />
      </div>
    </div>
  );
}
