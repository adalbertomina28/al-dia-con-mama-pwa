import { useMemo, useState } from 'react';
import {
  HeartHandshake,
  LogOut,
  RefreshCw,
  Loader2,
  AlertCircle,
} from 'lucide-react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { useMedicationsData } from './hooks/useMedicationsData';
import type { MedicationType, MedicationWithDetails } from './types/database';
import { calculateProjection } from './utils/inventory';
import { LoginScreen } from './components/LoginScreen';
import { BottomNav, type NavTab } from './components/BottomNav';
import { DailyDashboard } from './components/DailyDashboard';
import { SosView } from './components/SosView';
import { MedicalSummaryView } from './components/MedicalSummaryView';
import { ActivityFeedView } from './components/ActivityFeedView';
import { MedicationDetailView } from './components/MedicationDetailView';
import { RestockModal } from './components/RestockModal';
import { AdjustStockModal } from './components/AdjustStockModal';
import { MedicationFormModal } from './components/MedicationFormModal';

function AuthenticatedApp() {
  const { displayName, signOut } = useAuth();
  const {
    medications,
    activityLogs,
    loading,
    error,
    refresh,
    createMedication,
    updateMedication,
    archiveMedication,
    restockMedication,
    adjustStock,
    logSosDose,
    addPrescription,
    togglePrescriptionActive,
    deletePrescription,
  } = useMedicationsData();

  const [activeTab, setActiveTab] = useState<NavTab>('diarios');
  const [selectedMedId, setSelectedMedId] = useState<string | null>(null);
  const [restockTarget, setRestockTarget] = useState<MedicationWithDetails | null>(
    null
  );
  const [adjustTarget, setAdjustTarget] = useState<MedicationWithDetails | null>(
    null
  );
  const [formState, setFormState] = useState<{
    open: boolean;
    editing: MedicationWithDetails | null;
    defaultType: MedicationType;
  }>({ open: false, editing: null, defaultType: 'diario' });
  const [refreshing, setRefreshing] = useState(false);

  const selectedMed = useMemo(
    () => medications.find((m) => m.id === selectedMedId) ?? null,
    [medications, selectedMedId]
  );

  const criticalCount = useMemo(() => {
    return medications
      .filter((m) => m.tipo === 'diario')
      .filter((m) => {
        const inv = m.inventory;
        const proj = calculateProjection(
          inv?.cantidad_base ?? 0,
          inv?.fecha_conteo ?? new Date().toISOString().slice(0, 10),
          m.dosis_diaria,
          inv?.umbral_alerta_dias ?? 5
        );
        return proj.estadoSemaforo === 'rojo';
      }).length;
  }, [medications]);

  const handleRefresh = async () => {
    setRefreshing(true);
    await refresh();
    setRefreshing(false);
  };

  return (
    <div className="min-h-dvh bg-stone-50 pb-24">
      {/* Header */}
      <header className="no-print sticky top-0 z-20 bg-white/95 backdrop-blur border-b border-stone-200">
        <div className="max-w-lg mx-auto px-4 h-16 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-teal-700 text-white flex items-center justify-center shrink-0">
              <HeartHandshake className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h1 className="text-base font-bold text-stone-900 leading-tight truncate">
                Al Día con Mamá
              </h1>
              <p className="text-xs text-stone-500 truncate">
                Hola, {displayName}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleRefresh}
              aria-label="Actualizar datos"
              className="w-11 h-11 rounded-xl hover:bg-stone-100 text-stone-600 flex items-center justify-center cursor-pointer"
            >
              <RefreshCw
                className={`w-5 h-5 ${refreshing ? 'animate-spin text-teal-700' : ''}`}
              />
            </button>
            <button
              type="button"
              onClick={() => void signOut()}
              aria-label="Cerrar sesión"
              className="w-11 h-11 rounded-xl hover:bg-stone-100 text-stone-600 flex items-center justify-center cursor-pointer"
            >
              <LogOut className="w-5 h-5" />
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-lg mx-auto px-4 pt-4">
        {error && (
          <div className="mb-4 rounded-2xl bg-red-50 border border-red-200 p-3.5 text-sm text-red-900 flex items-start gap-2.5">
            <AlertCircle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold">Error de conexión</p>
              <p className="text-xs mt-0.5">{error}</p>
            </div>
          </div>
        )}

        {loading ? (
          <div className="py-16 flex flex-col items-center justify-center gap-3 text-stone-500">
            <Loader2 className="w-8 h-8 animate-spin text-teal-700" />
            <p className="text-sm font-medium">Cargando medicamentos...</p>
          </div>
        ) : selectedMed ? (
          <MedicationDetailView
            medication={selectedMed}
            onBack={() => setSelectedMedId(null)}
            onRestock={() => setRestockTarget(selectedMed)}
            onAdjustStock={() => setAdjustTarget(selectedMed)}
            onEdit={() =>
              setFormState({
                open: true,
                editing: selectedMed,
                defaultType: selectedMed.tipo,
              })
            }
            onArchive={() => archiveMedication(selectedMed.id)}
            onAddPrescription={(input) => addPrescription(selectedMed.id, input)}
            onTogglePrescription={togglePrescriptionActive}
            onDeletePrescription={deletePrescription}
          />
        ) : (
          <>
            {activeTab === 'diarios' && (
              <DailyDashboard
                medications={medications}
                onRestock={(med) => setRestockTarget(med)}
                onSelectDetail={(med) => setSelectedMedId(med.id)}
                onAddNew={() =>
                  setFormState({ open: true, editing: null, defaultType: 'diario' })
                }
              />
            )}

            {activeTab === 'sos' && (
              <SosView
                medications={medications}
                onLogDose={(med) => logSosDose(med)}
                onRestock={(med) => setRestockTarget(med)}
                onSelectDetail={(med) => setSelectedMedId(med.id)}
                onAddNewSos={() =>
                  setFormState({ open: true, editing: null, defaultType: 'sos' })
                }
              />
            )}

            {activeTab === 'resumen' && (
              <MedicalSummaryView medications={medications} />
            )}

            {activeTab === 'actividad' && (
              <ActivityFeedView logs={activityLogs} />
            )}
          </>
        )}
      </main>

      <BottomNav
        activeTab={activeTab}
        onChange={(tab) => {
          setSelectedMedId(null);
          setActiveTab(tab);
        }}
        criticalCount={criticalCount}
      />

      {/* Modales */}
      {restockTarget && (
        <RestockModal
          medication={restockTarget}
          onClose={() => setRestockTarget(null)}
          onConfirm={(qty, exp, nota) =>
            restockMedication(restockTarget, qty, exp, nota)
          }
        />
      )}

      {adjustTarget && (
        <AdjustStockModal
          medication={adjustTarget}
          onClose={() => setAdjustTarget(null)}
          onConfirm={(qty, exp, nota) =>
            adjustStock(adjustTarget, qty, exp, nota)
          }
        />
      )}

      {formState.open && (
        <MedicationFormModal
          initialMedication={formState.editing}
          defaultType={formState.defaultType}
          onClose={() =>
            setFormState({ open: false, editing: null, defaultType: 'diario' })
          }
          onSubmit={(input) =>
            formState.editing
              ? updateMedication(formState.editing, input)
              : createMedication(input)
          }
        />
      )}
    </div>
  );
}

function RootRouter() {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-dvh bg-stone-50 flex flex-col items-center justify-center gap-3 text-stone-600">
        <Loader2 className="w-8 h-8 animate-spin text-teal-700" />
        <p className="text-sm font-medium">Iniciando Al Día con Mamá...</p>
      </div>
    );
  }

  return user ? <AuthenticatedApp /> : <LoginScreen />;
}

export default function App() {
  return (
    <AuthProvider>
      <RootRouter />
    </AuthProvider>
  );
}
