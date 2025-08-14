import React, { useState } from 'react';
import { cleanupDuplicateGroups, getCurrentGroupStatus } from '../lib/cleanupGroups';
import { Button } from './ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from './ui/card';
import { Alert, AlertDescription } from './ui/alert';
import { Badge } from './ui/badge';

export default function AdminPanel() {
  const [isLoading, setIsLoading] = useState(false);
  const [result, setResult] = useState<any>(null);
  const [currentStatus, setCurrentStatus] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);

  const handleCleanup = async () => {
    setIsLoading(true);
    setError(null);
    setResult(null);
    
    try {
      const cleanupResult = await cleanupDuplicateGroups();
      setResult(cleanupResult);
      
      if (cleanupResult.success) {
        // Refresh status after cleanup
        await refreshStatus();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred');
    } finally {
      setIsLoading(false);
    }
  };

  const refreshStatus = async () => {
    try {
      const status = await getCurrentGroupStatus();
      setCurrentStatus(status);
    } catch (err) {
      console.error('Error refreshing status:', err);
    }
  };

  const handleRefreshStatus = async () => {
    await refreshStatus();
  };

  // Load initial status
  React.useEffect(() => {
    refreshStatus();
  }, []);

  return (
    <div className="container mx-auto p-6 max-w-4xl">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-900 mb-2">Admin Panel - Group Cleanup</h1>
        <p className="text-gray-600">
          Clean up duplicate groups and ensure only two weekend getaway groups exist
        </p>
      </div>

      {/* Current Status */}
      <Card className="mb-6">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            📊 Current Database Status
            <Button 
              variant="outline" 
              size="sm" 
              onClick={handleRefreshStatus}
              disabled={isLoading}
            >
              🔄 Refresh
            </Button>
          </CardTitle>
          <CardDescription>
            Current state of groups in your database
          </CardDescription>
        </CardHeader>
        <CardContent>
          {currentStatus ? (
            <div className="space-y-4">
              <div className="grid grid-cols-3 gap-4">
                <div className="text-center p-4 bg-blue-50 rounded-lg">
                  <div className="text-2xl font-bold text-blue-600">{currentStatus.totalGroups}</div>
                  <div className="text-sm text-blue-500">Total Groups</div>
                </div>
                <div className="text-center p-4 bg-green-50 rounded-lg">
                  <div className="text-2xl font-bold text-green-600">{currentStatus.weekendGroups}</div>
                  <div className="text-sm text-green-500">Weekend Groups</div>
                </div>
                <div className="text-center p-4 bg-orange-50 rounded-lg">
                  <div className="text-2xl font-bold text-orange-600">{currentStatus.regularGroups}</div>
                  <div className="text-sm text-orange-500">Regular Groups</div>
                </div>
              </div>
              
              {currentStatus.details.length > 0 && (
                <div>
                  <h4 className="font-semibold mb-2">Group Details:</h4>
                  <div className="space-y-2 max-h-60 overflow-y-auto">
                    {currentStatus.details.map((group: any, index: number) => (
                      <div key={group.id || index} className="flex items-center gap-2 p-2 bg-gray-50 rounded">
                        <Badge variant={group.groupType === 'weekend-getaway' ? 'default' : 'secondary'}>
                          {group.groupType || 'regular'}
                        </Badge>
                        <span className="font-medium">{group.name}</span>
                        {group.groupNumber && (
                          <Badge variant="outline">#{group.groupNumber}</Badge>
                        )}
                        <span className="text-sm text-gray-500">
                          {group.currentMembers}/{group.maxMembers} members
                        </span>
                        {group.region && (
                          <span className="text-sm text-gray-500">• {group.region}</span>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="text-center py-4 text-gray-500">Loading status...</div>
          )}
        </CardContent>
      </Card>

      {/* Cleanup Action */}
      <Card className="mb-6">
        <CardHeader>
          <CardTitle>🧹 Clean Up Duplicate Groups</CardTitle>
          <CardDescription>
            This will delete all existing groups and create only two clean weekend getaway groups (Group 1 and Group 2).
            <br />
            <strong className="text-red-600">⚠️ This action cannot be undone!</strong>
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Button 
            onClick={handleCleanup} 
            disabled={isLoading}
            className="w-full"
            variant="destructive"
          >
            {isLoading ? '🔄 Cleaning up...' : '🗑️ Clean Up All Groups'}
          </Button>
        </CardContent>
      </Card>

      {/* Results */}
      {result && (
        <Card className="mb-6">
          <CardHeader>
            <CardTitle className={result.success ? 'text-green-600' : 'text-red-600'}>
              {result.success ? '✅ Cleanup Complete' : '❌ Cleanup Failed'}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <Alert className={result.success ? 'border-green-200 bg-green-50' : 'border-red-200 bg-red-50'}>
              <AlertDescription className={result.success ? 'text-green-800' : 'text-red-800'}>
                {result.message}
              </AlertDescription>
            </Alert>
            
            {result.success && (
              <div className="mt-4 p-4 bg-green-50 rounded-lg">
                <h4 className="font-semibold text-green-800 mb-2">Summary:</h4>
                <ul className="text-green-700 space-y-1">
                  <li>• Deleted {result.deletedCount} duplicate groups</li>
                  <li>• Created {result.createdCount} clean weekend getaway groups</li>
                  <li>• Your database now contains only Group 1 and Group 2</li>
                </ul>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Error Display */}
      {error && (
        <Card className="mb-6 border-red-200">
          <CardHeader>
            <CardTitle className="text-red-600">❌ Error</CardTitle>
          </CardHeader>
          <CardContent>
            <Alert className="border-red-200 bg-red-50">
              <AlertDescription className="text-red-800">
                {error}
              </AlertDescription>
            </Alert>
          </CardContent>
        </Card>
      )}

      {/* Instructions */}
      <Card>
        <CardHeader>
          <CardTitle>📋 Instructions</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-2 text-sm text-gray-600">
            <p>1. <strong>Check Current Status:</strong> Review the current groups in your database</p>
            <p>2. <strong>Run Cleanup:</strong> Click the cleanup button to remove all duplicate groups</p>
            <p>3. <strong>Verification:</strong> The system will verify that only 2 groups remain</p>
            <p>4. <strong>Result:</strong> You'll have exactly Group 1 and Group 2, both empty and ready for users</p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
