import {useAsyncActivity} from '@/components/delayed/AsyncActivity';
import {ConnectivityDiagnostics} from '@/components/admin/ConnectivityDiagnostics';
import {TriTowersDiagnostics} from '@/components/admin/TriTowersDiagnostics';
import {LobbyBanner,type LobbyMode} from '@/components/midnight/LobbyBanner';
import {GameDefaultsConfig} from '@/components/GameDefaultsConfig';
import {ArcadeSwitchboard} from '@/components/arcade/ArcadeSwitchboard';
import { FreshLaunchSplash } from '@/components/FreshLaunchSplash';
import { LobbyOnboarding } from '@/components/LobbyOnboarding';
import {Run21CaptureIndicator,Run21Diagnostics} from '@/components/admin/Run21Diagnostics';
import { lazy, Suspense, useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuthGuard } from "@/hooks/useAuthGuard";
import { signOutLocal } from "@/lib/authSession";
import { Button } from "@/components/ui/button";
import { GameLobby } from "@/components/GameLobby";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useToast } from "@/hooks/use-toast";
import { UserCircle, Trash2, ShieldAlert, Wrench, Settings, FlaskConical, TimerOff } from "lucide-react";
import { useNoTimersEnabled, setNoTimersEnabled } from "@/lib/geometryLab/noTimersStore";
import { useGameFreezeTraceEnabled, setGameFreezeTraceEnabled } from "@/lib/gameFreezeTraceSetting";
import { useGlobalDebugMode } from "@/lib/debugHarness/useGlobalDebugMode";
import {
  isWartimeEnabled,
  setWartimeEnabled,
  subscribeWartimeEnabled,
} from "@/lib/wartimeDebug/core";
import {
  COVERAGE_CATEGORIES,
  getWartimeCoverage,
  getWartimeCoverageVersion,
  subscribeWartimeCoverage,
  type CoverageCategory,
  type SurfaceCoverage,
} from "@/lib/wartimeDebug/surfaces";
import { useSyncExternalStore } from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { VisualPreferences } from "@/components/VisualPreferences";
import { PlayerManagement } from "@/components/PlayerManagement";
import { MyGameHistory } from "@/components/MyGameHistory";
import { GameRules } from "@/components/GameRules";
import { CustomGameNamesManager } from "@/components/CustomGameNamesManager";
import { useMaintenanceMode } from "@/hooks/useMaintenanceMode";
import { useMakeItTakeIt } from "@/hooks/useMakeItTakeIt";
import { useIsAdmin } from "@/hooks/useIsAdmin";
import { usePlayerBalance } from "@/hooks/usePlayerBalance";
import { TransactionHistoryDialog } from "@/components/TransactionHistoryDialog";
import { AdminPlayerListDialog } from "@/components/AdminPlayerListDialog";
// LayoutTuningAdminSection now lives inside Geometry Lab.
import { DebugPillsAdminSection } from "@/components/admin/DebugPillsAdminSection";
import { ArcadeOrderingPanel } from "@/components/admin/ArcadeOrderingPanel";
import { HillCountryImport } from "@/components/admin/HillCountryImport";
import { GeometryLab } from "@/components/admin/GeometryLab";
import { GeometryLabCrashBoundary } from "@/components/admin/GeometryLabCrashBoundary";
import { GeometryLabDraftProvider } from "@/lib/geometryLab/GeometryLabDraftProvider";
import { GeometryLabModalChrome } from "@/components/admin/GeometryLabModalChrome";
import { accountAmountIsNegative, formatAccountAmount } from "@/lib/accountMoney";
import { RecentLoginsDialog } from '@/components/RecentLoginsDialog';
import { UsageAnalyticsDialog } from '@/components/admin/UsageAnalyticsDialog';
import { invalidateTimerSettingsCache } from "@/hooks/useGlobalTimerSettings";

const AsyncMatchList=lazy(()=>import('./Delayed').then(m=>({default:m.MatchList})));

const Index = ({lobbyMode='multiplayer'}:{lobbyMode?:LobbyMode}) => {
  const [showLobbyDefaults,setShowLobbyDefaults]=useState(false);
  const navigate = useNavigate();
  const { toast } = useToast();
  const { user, isReady } = useAuthGuard({ pageLabel: "Index" });
  const [isLoading, setIsLoading] = useState(true);
  const asyncActivity=useAsyncActivity();
  const [lobbyReady, setLobbyReady] = useState(false);
  const [onboardingBlocked,setOnboardingBlocked] = useState(true);
  const [installPromptTarget,setInstallPromptTarget] = useState<HTMLDivElement|null>(null);
  const [openNotifications,setOpenNotifications] = useState(false);
  const [sessionCleanupRequired, setSessionCleanupRequired] = useState(false);
  const [showProfileDialog, setShowProfileDialog] = useState(false);
  const [currentUsername, setCurrentUsername] = useState("");
  const [newUsername, setNewUsername] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [isUpdating, setIsUpdating] = useState(false);
  const [isSuperuser, setIsSuperuser] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [showHistoryDialog, setShowHistoryDialog] = useState(false);
  const [showRulesDialog, setShowRulesDialog] = useState(false);
  const [allowBotDealers, setAllowBotDealers] = useState(false);
  const [loadingBotDealersSetting, setLoadingBotDealersSetting] = useState(true);
  const { isMaintenanceMode, loading: maintenanceLoading, toggleMaintenanceMode } = useMaintenanceMode();
  const { makeItTakeIt, loading: makeItTakeItLoading, toggleMakeItTakeIt } = useMakeItTakeIt();
  const [isTogglingMaintenance, setIsTogglingMaintenance] = useState(false);
  const [isTogglingMakeItTakeIt, setIsTogglingMakeItTakeIt] = useState(false);
  const { enabled: debugModeEnabled, loading: debugModeLoading, toggle: toggleDebugMode } = useGlobalDebugMode();
  const [isTogglingDebugMode, setIsTogglingDebugMode] = useState(false);
  const { isAdmin } = useIsAdmin(user?.id);
  const [accountParams,setAccountParams] = useSearchParams();
  const adminTarget = accountParams.get('adminPlayer');
  const selectedAdminPlayer = adminTarget && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(adminTarget) ? adminTarget : undefined;
  useEffect(() => { if (isAdmin && selectedAdminPlayer) setShowProfileDialog(true); }, [isAdmin, selectedAdminPlayer]);
  const { balance, loading: balanceLoading, error: balanceError, refetch: refetchBalance } = usePlayerBalance(user?.id);
  const [showBalanceDialog, setShowBalanceDialog] = useState(false);
  const [showAdminPlayerList, setShowAdminPlayerList] = useState(false);
  
  // Global timer settings - use strings for free text input, validate on save
  const [gameSetupTimer, setGameSetupTimer] = useState<string>("30");
  const [anteDecisionTimer, setAnteDecisionTimer] = useState<string>("30");
  const [loadingTimerSettings, setLoadingTimerSettings] = useState(true);
  const [savingTimerSettings, setSavingTimerSettings] = useState(false);

  const [showRecentLogins, setShowRecentLogins] = useState(false);
  const [usageAdmin, setUsageAdmin] = useState<string | null>(null);

  // Sync loading state from auth guard
  useEffect(() => {
    if (isReady) setIsLoading(false);
  }, [isReady]);

  // Fetch username when user is available
  useEffect(() => {
    if (user) fetchUsername(user.id);
  }, [user?.id]);

  // Refetch balance when dialog opens
  const handleBalanceButtonClick = () => {
    refetchBalance();
    if (isAdmin) {
      setShowAdminPlayerList(true);
    } else {
      setShowBalanceDialog(true);
    }
  };

  const fetchUsername = async (userId: string) => {
    const { data } = await supabase
      .from('profiles')
      .select('username, is_superuser')
      .eq('id', userId)
      .single();
    
    if (data) {
      setCurrentUsername(data.username);
      setIsSuperuser(data.is_superuser || false);
      
      // Fetch admin settings if superuser
      if (data.is_superuser) {
        fetchBotDealersSetting();
        fetchTimerSettings();
      }
    }
  };

  const fetchBotDealersSetting = async () => {
    setLoadingBotDealersSetting(true);
    const { data } = await supabase
      .from('game_defaults')
      .select('allow_bot_dealers')
      .eq('game_type', 'holm')
      .single();
    
    if (data) {
      setAllowBotDealers((data as any).allow_bot_dealers ?? false);
    }
    setLoadingBotDealersSetting(false);
  };

  const fetchTimerSettings = async () => {
    setLoadingTimerSettings(true);
    const { data, error } = await supabase
      .from('system_settings')
      .select('key, value')
      .in('key', ['game_setup_timer_seconds', 'ante_decision_timer_seconds']);
    
    if (!error && data) {
      for (const row of data) {
        const val = typeof row.value === 'number' ? row.value : parseInt(String(row.value), 10);
        if (row.key === 'game_setup_timer_seconds' && !isNaN(val)) {
          setGameSetupTimer(String(val));
        } else if (row.key === 'ante_decision_timer_seconds' && !isNaN(val)) {
          setAnteDecisionTimer(String(val));
        }
      }
    }
    setLoadingTimerSettings(false);
  };

  const saveTimerSetting = async (key: string, valueStr: string) => {
    // Validate: must be a positive integer
    const value = parseInt(valueStr, 10);
    if (isNaN(value) || value < 1) {
      toast({
        title: "Invalid value",
        description: "Please enter a positive integer",
        variant: "destructive",
      });
      return;
    }
    
    setSavingTimerSettings(true);
    
    // Upsert the setting
    const { error } = await supabase
      .from('system_settings')
      .upsert({ key, value: value, updated_at: new Date().toISOString() }, { onConflict: 'key' });
    
    if (error) {
      console.error('[ADMIN] Error saving timer setting:', error);
      toast({
        title: "Error",
        description: "Failed to save timer setting",
        variant: "destructive",
      });
    } else {
      // Invalidate cache so all components pick up new value
      invalidateTimerSettingsCache();
      toast({
        title: "Success",
        description: "Timer setting saved",
      });
    }
    setSavingTimerSettings(false);
  };

  const handleToggleBotDealers = async (enabled: boolean) => {
    setAllowBotDealers(enabled);
    
    // Update both game types
    const { error } = await supabase
      .from('game_defaults')
      .update({ allow_bot_dealers: enabled } as any)
      .in('game_type', ['holm', '3-5-7']);
    
    if (error) {
      console.error('[ADMIN] Error updating bot dealers setting:', error);
      toast({
        title: "Error",
        description: "Failed to update setting",
        variant: "destructive",
      });
      setAllowBotDealers(!enabled); // Revert
    } else {
      toast({
        title: "Success",
        description: enabled ? "Bot dealers enabled" : "Bot dealers disabled",
      });
    }
  };

  const handleDeleteAllSessions = async () => {
    if (!isSuperuser) return;
    
    setIsDeleting(true);
    
    try {
      // CRITICAL: Get only NON-real-money games for deletion
      // Real money games are NEVER deleted - they are retained for 30 days
      const { data: deletableGames, error: fetchError } = await supabase
        .from('games')
        .select('id')
        .eq('real_money', false);
      
      if (fetchError) throw fetchError;
      
      if (!deletableGames || deletableGames.length === 0) {
        toast({
          title: "Info",
          description: "No non-real-money sessions to delete (real money games are protected)",
        });
        setIsDeleting(false);
        return;
      }
      
      const gameIds = deletableGames.map(g => g.id);
      
      for (const gameId of gameIds) {
        const { data, error } = await supabase.rpc('admin_blast_fake_money_game', { p_game_id: gameId });
        if (error) throw error;
        const outcome = (data as { outcome?: string } | null)?.outcome;
        if (outcome !== 'deleted' && outcome !== 'already-deleted') throw new Error('Session cleanup was not accepted.');
      }

      // Count real money games that were protected
      const { count: realMoneyCount } = await supabase
        .from('games')
        .select('id', { count: 'exact', head: true })
        .eq('real_money', true);
      
      toast({
        title: "Success",
        description: `Deleted ${gameIds.length} session(s). ${realMoneyCount || 0} real money session(s) protected.`,
      });
      
      // Refresh the page to update the game list
      window.location.reload();
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message || "Failed to delete sessions",
        variant: "destructive",
      });
    } finally {
      setIsDeleting(false);
    }
  };

  const handleDeleteFakeMoneyOnly = async () => {
    if (!isSuperuser) return;

    setIsDeleting(true);

    try {
      const { data, error } = await supabase.rpc('admin_delete_fake_money_games');

      if (error) throw error;

      const count = (data as number) ?? 0;
      toast({
        title: count > 0 ? "Success" : "Info",
        description: count > 0
          ? `Deleted ${count} fake money session(s)`
          : "No fake money sessions to delete",
      });

      if (count > 0) window.location.reload();
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message || "Failed to delete fake money sessions",
        variant: "destructive",
      });
    } finally {
      setIsDeleting(false);
    }
  };

  const handleLogout = async () => {
    try {
      const { recordRouteRedirect } = await import("@/lib/authEjectionLedger");
      recordRouteRedirect({
        from: window.location.pathname,
        to: "/auth",
        reason: "explicit-logout",
        caller: "Index#handleLogout",
        playerId: user?.id ?? null,
      });
    } catch { /* noop */ }
    try {
      const { markIntentionalSignOut, consumeIntentionalSignOut } = await import("@/lib/authInvalidationCause");
      markIntentionalSignOut("Index#handleLogout");
      try {
        await signOutLocal(supabase.auth, setSessionCleanupRequired);
      } finally {
        // A failed logout must not classify later transient loss as intentional.
        consumeIntentionalSignOut();
      }
      navigate("/auth");
    } catch (error) {
      console.error('Logout error:', error);
      toast({
        title: 'Could not log out',
        description: error instanceof Error ? error.message : 'Please check your connection and try again.',
        variant: 'destructive',
      });
    }
  };


  const handleUpdateUsername = async () => {
    if (!user || !newUsername.trim()) {
      toast({
        title: "Error",
        description: "Please enter a valid username",
        variant: "destructive",
      });
      return;
    }

    setIsUpdating(true);

    const { error } = await supabase
      .from('profiles')
      .update({ username: newUsername.trim() })
      .eq('id', user.id);

    setIsUpdating(false);

    if (error) {
      toast({
        title: "Error",
        description: "Failed to update username",
        variant: "destructive",
      });
      return;
    }

    setCurrentUsername(newUsername.trim());
    setNewUsername("");
    toast({
      title: "Success",
      description: "Username updated successfully",
    });
    setShowProfileDialog(false);
  };

  const handleUpdatePassword = async () => {
    if (!newPassword || newPassword.length < 6) {
      toast({
        title: "Error",
        description: "Password must be at least 6 characters",
        variant: "destructive",
      });
      return;
    }

    if (newPassword !== confirmPassword) {
      toast({
        title: "Error",
        description: "Passwords do not match",
        variant: "destructive",
      });
      return;
    }

    setIsUpdating(true);

    const { error } = await supabase.auth.updateUser({
      password: newPassword
    });

    setIsUpdating(false);

    if (error) {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
      return;
    }

    setNewPassword("");
    setConfirmPassword("");
    toast({
      title: "Success",
      description: "Password updated successfully",
    });
    setShowProfileDialog(false);
  };

  if (sessionCleanupRequired) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-4 bg-background p-4">
        <p>Your session has ended. Finish logging out to sign in again.</p>
        <Button onClick={handleLogout}>Logout</Button>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <p className="text-foreground text-xl">Loading...</p>
      </div>
    );
  }

  if (!user) {
    return null; // Will redirect to /auth
  }

  return (
    <div className="min-h-screen midnight-lobby">
      <FreshLaunchSplash userId={user.id} ready={(!asyncActivity||asyncActivity.ready||!!asyncActivity.error)&&(lobbyMode!=='multiplayer'||lobbyReady) && !!currentUsername && !balanceLoading && !balanceError && !maintenanceLoading && !isMaintenanceMode} />
      <div className="max-w-4xl mx-auto space-y-4">
        <div className="flex items-center justify-between gap-2" data-lobby-header>
          {/* Left-aligned username + balance button */}
          <Button 
            variant="outline" 
            size="sm"
            onClick={handleBalanceButtonClick}
            className="flex-1 min-w-0 h-8 px-2 justify-between"
            title={balanceError ? "Balance unavailable — open to retry" : balanceLoading ? "Loading balance" : isAdmin ? "Player Balances" : "My Balance"}
          >
            <span className="min-w-0 flex-1 truncate text-left" title={currentUsername} data-lobby-username>
              {currentUsername}
            </span>
            <span 
              className={`font-bold flex-shrink-0 ${
                balance === null ? 'text-muted-foreground' : accountAmountIsNegative(balance) ? 'text-red-500' : 'text-green-500'
              }`}
            >
              {balance === null ? "—" : `$${formatAccountAmount(balance)}`}
            </span>
          </Button>
          

          {/* Keep preferences pinned; secondary actions share one overflow menu. */}
          <div className="flex gap-1.5 flex-shrink-0">
            <Button 
              variant="outline" 
              size="sm"
              onClick={() => {setOpenNotifications(false);setShowProfileDialog(true);}}
              className="h-8 w-8 p-0"
              title="Profile Settings"
              aria-label="Profile Settings"
            >
              <UserCircle className="w-4 h-4" />
            </Button>
            <LobbyOnboarding installPromptTarget={installPromptTarget} onDefaults={isAdmin?()=>setShowLobbyDefaults(true):undefined} userId={user.id} ready={lobbyMode==='multiplayer'&&lobbyReady&&!maintenanceLoading&&!isMaintenanceMode} blocked={onboardingBlocked||showLobbyDefaults||showProfileDialog||showHistoryDialog||showRulesDialog||showBalanceDialog||showAdminPlayerList||showRecentLogins||usageAdmin===user.id||!!selectedAdminPlayer} onRules={()=>setShowRulesDialog(true)} onHistory={()=>setShowHistoryDialog(true)} onLogin={()=>navigate('/auth')} onLogout={()=>void handleLogout()} onOpenSettings={()=>{setOpenNotifications(true);setShowProfileDialog(true);}}/>
          </div>
        </div>
        <div ref={setInstallPromptTarget} className="empty:hidden" />
        <Run21CaptureIndicator/>
        {import.meta.env.DEV && import.meta.env.VITE_HILL_COUNTRY_PLAYTEST && lobbyMode!=='arcade' && (
          <a className="block rounded-lg border border-amber-300/40 p-3 text-center text-amber-100"
            referrerPolicy="no-referrer" href={import.meta.env.VITE_HILL_COUNTRY_PLAYTEST.replace('/arcade/hill-country#','/#')}>
            Hill Country Golf · {lobbyMode==='multiplayer'?'Live':'Async'} playtest
          </a>
        )}
        <LobbyBanner disabled={isMaintenanceMode&&!isAdmin}/>
        {lobbyMode==='multiplayer'?<GameLobby userId={user.id} isMaintenanceMode={isMaintenanceMode} onInitialLoad={setLobbyReady} onOnboardingBlocked={setOnboardingBlocked}/>:lobbyMode==='arcade'?<ArcadeSwitchboard userId={user.id} embedded/>:<Suspense fallback={<p role="status">Loading matches…</p>}><AsyncMatchList userId={user.id}/></Suspense>}
        {isAdmin&&<GameDefaultsConfig open={showLobbyDefaults} onOpenChange={setShowLobbyDefaults}/>}
      </div>

        <Dialog open={showProfileDialog} onOpenChange={open=>{setShowProfileDialog(open);if(!open&&selectedAdminPlayer){const next=new URLSearchParams(accountParams);next.delete('adminPlayer');setAccountParams(next,{replace:true});}}}>
        <DialogContent className="max-w-md h-[85vh] max-h-[85vh] flex flex-col overflow-hidden">
          <DialogHeader>
            <DialogTitle>Settings</DialogTitle>
            <DialogDescription>
              {isAdmin ? "Manage your profile and admin settings" : "Update your profile, password, or visual preferences"}
            </DialogDescription>
          </DialogHeader>
          
          {isAdmin ? (
            <Tabs key={selectedAdminPlayer} defaultValue={selectedAdminPlayer ? 'admin' : 'profile'} className="w-full flex flex-col flex-1 min-h-0">
              <TabsList className="grid w-full grid-cols-3">
                <TabsTrigger value="profile" className="flex items-center gap-1.5">
                  <UserCircle className="h-4 w-4" />
                  Profile
                </TabsTrigger>
                <TabsTrigger value="admin" className="flex items-center gap-1.5">
                  <ShieldAlert className="h-4 w-4" />
                  Admin
                </TabsTrigger>
                <TabsTrigger value="geometry" className="flex items-center gap-1.5">
                  📐
                  Geometry Lab
                </TabsTrigger>
              </TabsList>
              
              <TabsContent value="profile" className="flex-1 min-h-0">
                <ScrollArea className="h-full pr-4 overscroll-contain">
                  <div className="space-y-6 pt-2">
                    {/* Visual Preferences Section */}
                    {user && <VisualPreferences userId={user.id} disabled={false} openNotifications={openNotifications} />}

                    {/* Username Section */}
                    <div className="space-y-3">
                      <div className="pb-2 border-b">
                        <h3 className="font-semibold">Username</h3>
                        <p className="text-sm text-muted-foreground">Current: {currentUsername}</p>
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="new-username">New Username</Label>
                        <Input
                          id="new-username"
                          value={newUsername}
                          onChange={(e) => setNewUsername(e.target.value)}
                          placeholder="Enter new username"
                          autoFocus={false}
                        />
                      </div>
                      <Button 
                        onClick={handleUpdateUsername} 
                        disabled={isUpdating || !newUsername.trim()}
                        className="w-full"
                      >
                        Update Username
                      </Button>
                    </div>

                    {/* Password Section */}
                    <div className="space-y-3">
                      <div className="pb-2 border-b">
                        <h3 className="font-semibold">Password</h3>
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="new-password">New Password</Label>
                        <Input
                          id="new-password"
                          type="password"
                          value={newPassword}
                          onChange={(e) => setNewPassword(e.target.value)}
                          placeholder="Enter new password"
                          autoFocus={false}
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="confirm-password">Confirm Password</Label>
                        <Input
                          id="confirm-password"
                          type="password"
                          value={confirmPassword}
                          onChange={(e) => setConfirmPassword(e.target.value)}
                          placeholder="Confirm new password"
                          autoFocus={false}
                        />
                      </div>
                      <Button 
                        onClick={handleUpdatePassword} 
                        disabled={isUpdating || !newPassword || !confirmPassword}
                        className="w-full"
                      >
                        Update Password
                      </Button>
                    </div>
                  </div>
                </ScrollArea>
              </TabsContent>
              
              <TabsContent value="admin" className="flex-1 min-h-0">
                <ScrollArea className="h-full pr-4 overscroll-contain">
                  <div className="space-y-4 pt-2">
                    <ConnectivityDiagnostics/>
                    <Run21Diagnostics/>
                    <TriTowersDiagnostics/>
                    <div className="flex flex-wrap gap-2">
                      <Button variant="outline" onClick={() => setShowRecentLogins(true)}>Recent logins</Button>
                      {isAdmin && <Button variant="outline" onClick={() => setUsageAdmin(user.id)}>Usage Analytics</Button>}
                    </div>
                    <ArcadeOrderingPanel />
                    {isAdmin && import.meta.env.DEV && import.meta.env.VITE_HILL_COUNTRY_PLAYTEST && <HillCountryImport />}
                    {/* Under Maintenance Toggle */}
                    <div className="flex items-center justify-between py-2 bg-amber-900/20 rounded-lg px-3 border border-amber-600/30">
                      <div className="space-y-0.5">
                        <Label htmlFor="maintenance-mode" className="flex items-center gap-2">
                          <Wrench className="h-4 w-4 text-amber-500" />
                          Under Maintenance
                        </Label>
                        <p className="text-xs text-muted-foreground">
                          Blocks all non-admin users and ends active sessions immediately
                        </p>
                      </div>
                      <Switch
                        id="maintenance-mode"
                        checked={isMaintenanceMode}
                        onCheckedChange={async (enabled) => {
                          setIsTogglingMaintenance(true);
                          const success = await toggleMaintenanceMode(enabled);
                          setIsTogglingMaintenance(false);
                          if (success) {
                            toast({
                              title: enabled ? "Maintenance Mode Enabled" : "Maintenance Mode Disabled",
                              description: enabled ? "New sessions are blocked. Active games will finish before their sessions close." : "Users can now access the app",
                            });
                          } else {
                            toast({
                              title: "Error",
                              description: "Failed to toggle maintenance mode",
                              variant: "destructive",
                            });
                          }
                        }}
                        disabled={maintenanceLoading || isTogglingMaintenance}
                        className="data-[state=checked]:bg-amber-600"
                      />
                    </div>

                    {/* No Timers — global admin harness (sibling of Maintenance). */}
                    <NoTimersSettingRow />

                    <GameFreezeTraceSettingRow />

                    {/* Harnesses (master gate for game-rule harness profiles) */}
                    <div className="flex items-center justify-between py-2 bg-red-900/20 rounded-lg px-3 border border-red-600/30">
                      <div className="space-y-0.5">
                        <Label htmlFor="global-debug-mode" className="flex items-center gap-2">
                          <FlaskConical className="h-4 w-4 text-red-400" />
                          Harnesses
                        </Label>
                        <p className="text-xs text-muted-foreground">
                          Master gate for game-rule harness profiles. Network simulation is independent. OFF = game harness selections are ignored at runtime (selections preserved). Affects new games only.
                        </p>
                      </div>
                      <Switch
                        id="global-debug-mode"
                        checked={debugModeEnabled}
                        onCheckedChange={async (next) => {
                          setIsTogglingDebugMode(true);
                          const ok = await toggleDebugMode(next);
                          setIsTogglingDebugMode(false);
                          toast({
                            title: ok
                              ? next ? "Harnesses Enabled" : "Harnesses Disabled"
                              : "Error",
                            description: ok
                              ? next
                                ? "Configured harnesses are now active for NEW games."
                                : "Harness selections preserved but inert until re-enabled."
                              : "Failed to toggle Harnesses",
                            variant: ok ? "default" : "destructive",
                          });
                        }}
                        disabled={debugModeLoading || isTogglingDebugMode}
                        className="data-[state=checked]:bg-red-600"
                      />
                    </div>

                    {/* Wartime Debug (platform instrumentation framework) */}
                    <WartimeDebugSettingRow />

                    {/* Layout Tuning moved to Geometry Lab (Safe Areas). */}

                    {/* Debug Tools — per-pill visibility for the Debug Pill Tray */}
                    <DebugPillsAdminSection />


                    {/* Allow Bot Dealers Toggle */}
                    <div className="flex items-center justify-between py-2">
                      <div className="space-y-0.5">
                        <Label htmlFor="allow-bot-dealers">Allow Bot Dealers</Label>
                        <p className="text-xs text-muted-foreground">
                          When enabled, bots can be dealers and will auto-configure games
                        </p>
                      </div>
                      <Switch
                        id="allow-bot-dealers"
                        checked={allowBotDealers}
                        onCheckedChange={handleToggleBotDealers}
                        disabled={loadingBotDealersSetting}
                      />
                    </div>

                    {/* Make It Take It Toggle */}
                    <div className="flex items-center justify-between py-2 bg-green-900/20 rounded-lg px-3 border border-green-600/30">
                      <div className="space-y-0.5">
                        <Label htmlFor="make-it-take-it" className="flex items-center gap-2">
                          🎯 Make It Take It
                        </Label>
                        <p className="text-xs text-muted-foreground">
                          Winner becomes dealer. In dice games, dealer rolls first.
                        </p>
                      </div>
                      <Switch
                        id="make-it-take-it"
                        checked={makeItTakeIt}
                        onCheckedChange={async (enabled) => {
                          setIsTogglingMakeItTakeIt(true);
                          const success = await toggleMakeItTakeIt(enabled);
                          setIsTogglingMakeItTakeIt(false);
                          if (success) {
                            toast({
                              title: enabled ? "Make It Take It Enabled" : "Make It Take It Disabled",
                              description: enabled 
                                ? "Winner will become dealer, dice games start with dealer" 
                                : "Normal dealer rotation restored",
                            });
                          } else {
                            toast({
                              title: "Error",
                              description: "Failed to toggle Make It Take It",
                              variant: "destructive",
                            });
                          }
                        }}
                        disabled={makeItTakeItLoading || isTogglingMakeItTakeIt}
                        className="data-[state=checked]:bg-green-600"
                      />
                    </div>

                    {/* Timer Settings */}
                    <div className="space-y-3 py-2 border-t border-border">
                      <Label className="text-sm font-semibold">Timer Settings</Label>
                      <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-1">
                          <Label htmlFor="game-setup-timer" className="text-xs text-muted-foreground">
                            Game Setup (seconds)
                          </Label>
                          <div className="flex gap-2">
                            <Input
                              id="game-setup-timer"
                              type="text"
                              inputMode="numeric"
                              value={gameSetupTimer}
                              onChange={(e) => setGameSetupTimer(e.target.value)}
                              disabled={loadingTimerSettings || savingTimerSettings}
                              className="w-20"
                            />
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => saveTimerSetting('game_setup_timer_seconds', gameSetupTimer)}
                              disabled={loadingTimerSettings || savingTimerSettings}
                            >
                              Save
                            </Button>
                          </div>
                        </div>
                        <div className="space-y-1">
                          <Label htmlFor="ante-decision-timer" className="text-xs text-muted-foreground">
                            Ante Decision (seconds)
                          </Label>
                          <div className="flex gap-2">
                            <Input
                              id="ante-decision-timer"
                              type="text"
                              inputMode="numeric"
                              value={anteDecisionTimer}
                              onChange={(e) => setAnteDecisionTimer(e.target.value)}
                              disabled={loadingTimerSettings || savingTimerSettings}
                              className="w-20"
                            />
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => saveTimerSetting('ante_decision_timer_seconds', anteDecisionTimer)}
                              disabled={loadingTimerSettings || savingTimerSettings}
                            >
                              Save
                            </Button>
                          </div>
                        </div>
                      </div>
                      <p className="text-xs text-muted-foreground">
                        How long dealers have to configure games and players have to ante up
                      </p>
                    </div>

                    {/* Custom Game Names */}
                    <CustomGameNamesManager />

                    {/* Player Management */}
                    {user && <PlayerManagement currentUserId={user.id} selectedId={selectedAdminPlayer} />}
                    
                    {/* Danger Zone */}
                    <div className="pt-2 border-t border-destructive/30">
                      <p className="text-sm text-muted-foreground mb-3">
                        Danger zone: These actions cannot be undone.
                      </p>
                      <div className="space-y-2">
                        <AlertDialog>
                          <AlertDialogTrigger asChild>
                            <Button 
                              variant="outline" 
                              className="w-full border-amber-600/50 text-amber-400 hover:bg-amber-900/30"
                              disabled={isDeleting}
                            >
                              <Trash2 className="w-4 h-4 mr-2" />
                              {isDeleting ? "Deleting..." : "Delete Fake Money Sessions"}
                            </Button>
                          </AlertDialogTrigger>
                          <AlertDialogContent>
                            <AlertDialogHeader>
                              <AlertDialogTitle>Delete Fake Money Sessions?</AlertDialogTitle>
                              <AlertDialogDescription>
                                This will permanently delete all FAKE MONEY game sessions only. 
                                Real money sessions will be preserved. This action cannot be undone.
                              </AlertDialogDescription>
                            </AlertDialogHeader>
                            <AlertDialogFooter>
                              <AlertDialogCancel>Cancel</AlertDialogCancel>
                              <AlertDialogAction
                                onClick={handleDeleteFakeMoneyOnly}
                                className="bg-amber-600 text-white hover:bg-amber-500"
                              >
                                Yes, Delete Fake Money Only
                              </AlertDialogAction>
                            </AlertDialogFooter>
                          </AlertDialogContent>
                        </AlertDialog>
                        
                        <AlertDialog>
                          <AlertDialogTrigger asChild>
                            <Button 
                              variant="destructive" 
                              className="w-full"
                              disabled={isDeleting}
                            >
                              <Trash2 className="w-4 h-4 mr-2" />
                              {isDeleting ? "Deleting..." : "Delete All Sessions"}
                            </Button>
                          </AlertDialogTrigger>
                          <AlertDialogContent>
                            <AlertDialogHeader>
                              <AlertDialogTitle>Delete All Sessions?</AlertDialogTitle>
                              <AlertDialogDescription>
                                This will permanently delete ALL active and historical game sessions, 
                                including all player data, rounds, and game history. This action cannot be undone.
                              </AlertDialogDescription>
                            </AlertDialogHeader>
                            <AlertDialogFooter>
                              <AlertDialogCancel>Cancel</AlertDialogCancel>
                              <AlertDialogAction
                                onClick={handleDeleteAllSessions}
                                className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                              >
                                Yes, Delete All
                              </AlertDialogAction>
                            </AlertDialogFooter>
                          </AlertDialogContent>
                        </AlertDialog>
                      </div>
                    </div>
                  </div>
                </ScrollArea>
              </TabsContent>

              <TabsContent value="geometry" className="flex-1 min-h-0">
                <ScrollArea className="h-full pr-4 overscroll-contain">
                  {user && (
                    <GeometryLabCrashBoundary>
                      <GeometryLabDraftProvider>
                        <GeometryLabModalChrome>
                          <GeometryLab userId={user.id} />
                        </GeometryLabModalChrome>
                      </GeometryLabDraftProvider>
                    </GeometryLabCrashBoundary>
                  )}
                </ScrollArea>
              </TabsContent>
            </Tabs>
          ) : (
            <ScrollArea className="flex-1 min-h-0 pr-4 overscroll-contain">
              <div className="space-y-6">
                {/* Maintenance Mode Warning for non-admins */}
                {isMaintenanceMode && (
                  <div className="bg-amber-900/40 border border-amber-600/60 rounded-lg p-3 flex items-center gap-2">
                    <Wrench className="h-5 w-5 text-amber-400 flex-shrink-0" />
                    <p className="text-sm text-amber-200">
                      Profile changes are disabled during maintenance.
                    </p>
                  </div>
                )}

                {/* Visual Preferences Section */}
                {user && <VisualPreferences userId={user.id} disabled={isMaintenanceMode} openNotifications={openNotifications} />}

                {/* Username Section */}
                <div className="space-y-3">
                  <div className="pb-2 border-b">
                    <h3 className="font-semibold">Username</h3>
                    <p className="text-sm text-muted-foreground">Current: {currentUsername}</p>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="new-username">New Username</Label>
                    <Input
                      id="new-username"
                      value={newUsername}
                      onChange={(e) => setNewUsername(e.target.value)}
                      placeholder="Enter new username"
                      autoFocus={false}
                      disabled={isMaintenanceMode}
                    />
                  </div>
                  <Button 
                    onClick={handleUpdateUsername} 
                    disabled={isUpdating || !newUsername.trim() || isMaintenanceMode}
                    className="w-full"
                  >
                    Update Username
                  </Button>
                </div>

                {/* Password Section */}
                <div className="space-y-3">
                  <div className="pb-2 border-b">
                    <h3 className="font-semibold">Password</h3>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="new-password">New Password</Label>
                    <Input
                      id="new-password"
                      type="password"
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="Enter new password"
                      autoFocus={false}
                      disabled={isMaintenanceMode}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="confirm-password">Confirm Password</Label>
                    <Input
                      id="confirm-password"
                      type="password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Confirm new password"
                      autoFocus={false}
                      disabled={isMaintenanceMode}
                    />
                  </div>
                  <Button 
                    onClick={handleUpdatePassword} 
                    disabled={isUpdating || !newPassword || !confirmPassword || isMaintenanceMode}
                    className="w-full"
                  >
                    Update Password
                  </Button>
                </div>
              </div>
            </ScrollArea>
          )}
        </DialogContent>
      </Dialog>

      {user && (
        <MyGameHistory 
          userId={user.id} 
          open={showHistoryDialog} 
          onOpenChange={setShowHistoryDialog} 
        />
      )}

      <GameRules 
        open={showRulesDialog} 
        onOpenChange={setShowRulesDialog} 
      />

      {/* Transaction History Dialog (for non-admins) */}
      {user && (
        <TransactionHistoryDialog
          open={showBalanceDialog}
          onOpenChange={setShowBalanceDialog}
          profileId={user.id}
          playerName={currentUsername}
          isAdmin={isAdmin}
        />
      )}

      {/* Admin Player List Dialog */}
      {isAdmin && <RecentLoginsDialog open={showRecentLogins} onOpenChange={setShowRecentLogins}/>}
      {isAdmin && user && usageAdmin === user.id && <UsageAnalyticsDialog onClose={() => setUsageAdmin(null)}/>}
      {isAdmin && <AdminPlayerListDialog
        open={showAdminPlayerList}
        onOpenChange={setShowAdminPlayerList}
      />}
    </div>
  );
};

function NoTimersSettingRow() {
  const enabled = useNoTimersEnabled();
  const { toast } = useToast();
  const [busy, setBusy] = useState(false);
  return (
    <div className="flex items-center justify-between py-2 bg-slate-800/40 rounded-lg px-3 border border-slate-500/30">
      <div className="space-y-0.5">
        <Label htmlFor="no-timers" className="flex items-center gap-2">
          <TimerOff className="h-4 w-4 text-slate-300" />
          No Timers
        </Label>
        <p className="text-xs text-muted-foreground">
          Globally disables every timer/deadline auto-advance (client + server). Deadlines still write; flipping OFF restores normal behavior immediately.
        </p>
      </div>
      <Switch
        id="no-timers"
        checked={enabled}
        disabled={busy}
        onCheckedChange={async (next) => {
          setBusy(true);
          const ok = await setNoTimersEnabled(next);
          setBusy(false);
          toast({
            title: ok ? (next ? "No Timers Enabled" : "No Timers Disabled") : "Error",
            description: ok
              ? next
                ? "All timer/deadline-driven auto-advances are suppressed."
                : "Normal timer behavior restored on the next tick."
              : "Failed to toggle No Timers.",
            variant: ok ? "default" : "destructive",
          });
        }}
        className="data-[state=checked]:bg-slate-300"
      />
    </div>
  );
}

function GameFreezeTraceSettingRow() {
  const enabled = useGameFreezeTraceEnabled();
  const { toast } = useToast();
  const [busy, setBusy] = useState(false);
  return (
    <div className="flex items-center justify-between py-2 bg-slate-800/40 rounded-lg px-3 border border-slate-500/30">
      <div className="space-y-0.5">
        <Label htmlFor="game-freeze-trace" className="flex items-center gap-2">
          <FlaskConical className="h-4 w-4 text-slate-300" />
          Game Freeze Trace
        </Label>
        <p className="text-xs text-muted-foreground">
          Shows the player-operated GAME TRACE control in every active game. Independent of harnesses and Debug Tools; traces remain local until the player sends one incident capsule.
        </p>
      </div>
      <Switch
        id="game-freeze-trace"
        checked={enabled}
        disabled={busy}
        onCheckedChange={async (next) => {
          setBusy(true);
          const ok = await setGameFreezeTraceEnabled(next);
          setBusy(false);
          toast({
            title: ok ? (next ? 'Game Freeze Trace Enabled' : 'Game Freeze Trace Disabled') : 'Error',
            description: ok
              ? next
                ? 'GAME TRACE is now available in every active game.'
                : 'GAME TRACE is now hidden for all players.'
              : 'Failed to toggle Game Freeze Trace.',
            variant: ok ? 'default' : 'destructive',
          });
        }}
        className="data-[state=checked]:bg-slate-300"
      />
    </div>
  );
}

function WartimeDebugSettingRow() {
  const enabled = useSyncExternalStore(subscribeWartimeEnabled, isWartimeEnabled, isWartimeEnabled);
  const { toast } = useToast();
  const [showCoverage, setShowCoverage] = useState(false);
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between py-2 bg-amber-900/20 rounded-lg px-3 border border-amber-600/30">
        <div className="space-y-0.5">
          <Label htmlFor="wartime-debug" className="flex items-center gap-2">
            <FlaskConical className="h-4 w-4 text-amber-400" />
            Wartime Debug
          </Label>
          <p className="text-xs text-muted-foreground">
            Platform instrumentation framework. OFF = zero overhead. ON = the Wartime Debug panel appears (bottom tray) and recording can be started/stopped from the panel.
          </p>
        </div>
        <Switch
          id="wartime-debug"
          checked={enabled}
          onCheckedChange={(next) => {
            setWartimeEnabled(next);
            toast({
              title: next ? "Wartime Debug Enabled" : "Wartime Debug Disabled",
              description: next
                ? "Use the Wartime Debug panel (bottom tray) to start/stop recording."
                : "All wartime instrumentation collection halted.",
            });
          }}
          className="data-[state=checked]:bg-amber-600"
        />
      </div>
      <div className="rounded-lg border border-amber-600/20 bg-amber-900/10 px-3 py-2">
        <button
          type="button"
          onClick={() => setShowCoverage((v) => !v)}
          className="flex w-full items-center justify-between text-left text-sm font-medium text-amber-200"
        >
          <span>{showCoverage ? '▼' : '▶'} Wartime Coverage</span>
          <span className="text-[10px] text-muted-foreground">
            per-surface × category matrix
          </span>
        </button>
        {showCoverage ? <WartimeCoverageMatrix /> : null}
      </div>
    </div>
  );
}

function WartimeCoverageMatrix() {
  const rows = useSyncExternalStore(
    subscribeWartimeCoverage,
    getWartimeCoverage,
    getWartimeCoverage,
  );
  // Re-render on coverage version bump too
  useSyncExternalStore(subscribeWartimeCoverage, getWartimeCoverageVersion, getWartimeCoverageVersion);
  const cats: CoverageCategory[] = COVERAGE_CATEGORIES;
  const shortLabel: Record<CoverageCategory, string> = {
    IDENTITY: 'ID',
    OWNERSHIP: 'OWN',
    GEOMETRY: 'GEO',
    LIFECYCLE: 'LIFE',
    STATE: 'STA',
    RENDER: 'RDR',
  };
  return (
    <div className="mt-2">
      <table className="w-full table-fixed text-[10px]">
        <thead className="text-muted-foreground">
          <tr>
            <th className="px-1 py-1 text-left font-medium">Surface</th>
            {cats.map((c) => (
              <th
                key={c}
                className="px-0 py-1 text-center font-medium"
                style={{ width: 28 }}
                title={c}
              >
                {shortLabel[c]}
              </th>
            ))}
            <th className="px-1 py-1 text-right font-medium" style={{ width: 44 }}>
              wired
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => {
            const wiredCount = cats.reduce((n, c) => n + (row.categories[c] ? 1 : 0), 0);
            const total = cats.length;
            const fully = wiredCount === total;
            return (
              <tr key={row.surface} className="border-t border-border/40">
                <td className="truncate px-1 py-1 font-mono text-foreground">{row.surface}</td>
                {cats.map((c) => {
                  const ok = row.categories[c];
                  return (
                    <td key={c} className="px-0 py-1 text-center font-bold">
                      {ok ? (
                        <span className="text-emerald-500">✓</span>
                      ) : (
                        <span className="text-rose-500">✕</span>
                      )}
                    </td>
                  );
                })}
                <td
                  className={`px-1 py-1 text-right font-mono ${fully ? 'text-emerald-500' : wiredCount === 0 ? 'text-rose-500' : 'text-amber-500'}`}
                >
                  {wiredCount}/{total}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <p className="mt-2 text-[10px] text-muted-foreground">
        ✓ = category wired in code for this surface. ✕ = not yet wired. The
        "wired" column shows how many of the {COVERAGE_CATEGORIES.length}{' '}
        Phase-2 categories that surface has framework hooks for.
      </p>
    </div>
  );
}


export default Index;
