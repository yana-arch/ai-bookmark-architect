import React, { useState, useEffect, useMemo } from 'react';
import {
    Chart as ChartJS,
    CategoryScale,
    LinearScale,
    BarElement,
    LineElement,
    PointElement,
    ArcElement,
    Title,
    Tooltip,
    Legend,
} from 'chart.js';
import { Bar, Line, Doughnut } from 'react-chartjs-2';
import type { Bookmark, Folder, AnalyticsData } from '@/types';
import { systemRepo } from '@/src/db/repositories/system';
import { ChartIcon, XIcon } from '@/src/components/ui/Icons';
import { perfMonitor } from '@/src/performance';
import { formatNumber } from '@/src/utils/formatUtils';

// Register Chart.js components
ChartJS.register(
    CategoryScale,
    LinearScale,
    BarElement,
    LineElement,
    PointElement,
    ArcElement,
    Title,
    Tooltip,
    Legend
);

interface AnalyticsDashboardProps {
    bookmarks: Bookmark[];
    folders: (Folder | Bookmark)[];
    onClose: () => void;
}

const AnalyticsDashboard: React.FC<AnalyticsDashboardProps> = ({
    bookmarks,
    folders,
    onClose
}) => {
    const [analyticsData, setAnalyticsData] = useState<AnalyticsData | null>(null);
    const [isLoading, setIsLoading] = useState(true);

    useEffect(() => {
        const worker = new Worker(new URL('@/src/analyticsWorker.ts', import.meta.url), {
            type: 'module',
        });

        worker.onmessage = async (e: MessageEvent<AnalyticsData>) => {
            await perfMonitor.timeAsyncFunction('set_analytics_data', async () => {
                setAnalyticsData(e.data);
                await systemRepo.saveAnalytics(e.data);
                setIsLoading(false);
            });
        };

        perfMonitor.timeAsyncFunction('calculate_analytics', async () => {
            worker.postMessage({ bookmarks, folders });
        });

        return () => {
            worker.terminate();
        };
    }, [bookmarks, folders]);

    // Dark-mode optimized Chart.js options
    const chartOptions = {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
            legend: {
                position: 'top' as const,
                labels: {
                    color: '#9CA3AF',
                    font: { size: 11, weight: 'bold' as const },
                    boxWidth: 12,
                    padding: 12,
                },
            },
            tooltip: {
                backgroundColor: '#1E222B',
                titleColor: '#FFFFFF',
                bodyColor: '#D1D5DB',
                borderColor: 'rgba(255, 255, 255, 0.1)',
                borderWidth: 1,
                padding: 10,
                cornerRadius: 8,
            },
        },
        scales: {
            x: {
                ticks: {
                    color: '#9CA3AF',
                    font: { size: 10 },
                },
                grid: {
                    color: 'rgba(255, 255, 255, 0.05)',
                },
            },
            y: {
                ticks: {
                    color: '#9CA3AF',
                    font: { size: 10 },
                },
                grid: {
                    color: 'rgba(255, 255, 255, 0.05)',
                },
            },
        },
    };

    const doughnutOptions = {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
            legend: {
                position: 'right' as const,
                labels: {
                    color: '#9CA3AF',
                    font: { size: 10 },
                    boxWidth: 10,
                    padding: 8,
                },
            },
            tooltip: chartOptions.plugins.tooltip,
        },
    };

    const domainChartData = useMemo(() => ({
        labels: analyticsData?.topDomains.map(d => d.domain) || [],
        datasets: [{
            label: 'Bookmarks',
            data: analyticsData?.topDomains.map(d => d.count) || [],
            backgroundColor: 'rgba(14, 165, 233, 0.6)',
            borderColor: 'rgba(14, 165, 233, 1)',
            borderWidth: 1,
            borderRadius: 4,
        }],
    }), [analyticsData]);

    const folderChartData = useMemo(() => ({
        labels: analyticsData?.folderDistribution.map(f => f.folder) || [],
        datasets: [{
            label: 'Bookmarks',
            data: analyticsData?.folderDistribution.map(f => f.count) || [],
            backgroundColor: 'rgba(16, 185, 129, 0.6)',
            borderColor: 'rgba(16, 185, 129, 1)',
            borderWidth: 1,
            borderRadius: 4,
        }],
    }), [analyticsData]);

    const growthChartData = useMemo(() => ({
        labels: analyticsData?.growthTrends.map(t => t.date) || [],
        datasets: [
            {
                label: 'Bookmarks',
                data: analyticsData?.growthTrends.map(t => t.bookmarks) || [],
                borderColor: '#10B981',
                backgroundColor: 'rgba(16, 185, 129, 0.1)',
                fill: true,
                tension: 0.3,
            },
            {
                label: 'Folders',
                data: analyticsData?.growthTrends.map(t => t.folders) || [],
                borderColor: '#8B5CF6',
                backgroundColor: 'rgba(139, 92, 246, 0.1)',
                fill: true,
                tension: 0.3,
            },
        ],
    }), [analyticsData]);

    const tagChartData = useMemo(() => ({
        labels: analyticsData?.tagUsage.map(t => t.tag) || [],
        datasets: [{
            label: 'Usage Count',
            data: analyticsData?.tagUsage.map(t => t.count) || [],
            backgroundColor: [
                '#10B981', '#0EA5E9', '#F59E0B', '#EC4899', '#8B5CF6',
                '#06B6D4', '#F97316', '#64748B', '#84CC16', '#A855F7'
            ],
            borderWidth: 0,
        }],
    }), [analyticsData]);

    if (isLoading) {
        return (
            <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 backdrop-blur-sm">
                <div className="bg-[#1E222B] p-8 rounded-2xl shadow-2xl border border-white/10 text-center space-y-3">
                    <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-emerald-400 mx-auto"></div>
                    <p className="text-gray-300 text-sm font-medium">Computing analytics metrics...</p>
                </div>
            </div>
        );
    }

    return (
        <div className="fixed inset-0 bg-black/75 flex items-center justify-center z-50 p-4 backdrop-blur-sm animate-in fade-in duration-200">
            <div className="bg-[#181B22] border border-white/10 p-6 rounded-2xl shadow-2xl max-w-5xl w-full max-h-[90vh] overflow-y-auto custom-scrollbar">
                {/* Header */}
                <div className="flex justify-between items-center mb-6 pb-4 border-b border-white/5">
                    <div className="flex items-center space-x-2.5">
                        <div className="p-2 bg-emerald-500/10 rounded-lg border border-emerald-500/20">
                            <ChartIcon className="w-5 h-5 text-emerald-400" />
                        </div>
                        <div>
                            <h2 className="text-lg font-bold text-white tracking-tight uppercase">
                                Analytics & Library Insights
                            </h2>
                            <p className="text-xs text-gray-500">Real-time taxonomy distribution, AI performance, and library metrics</p>
                        </div>
                    </div>
                    <button
                        onClick={onClose}
                        className="p-1.5 text-gray-400 hover:text-white rounded-lg hover:bg-white/5 transition-colors"
                    >
                        <XIcon className="w-5 h-5" />
                    </button>
                </div>

                {/* Overview Stat Cards */}
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3.5 mb-6">
                    <div className="bg-[#1F242E] p-4 rounded-xl border border-white/5">
                        <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block mb-1">Total Bookmarks</span>
                        <p className="text-2xl font-bold text-emerald-400">{formatNumber(analyticsData?.totalBookmarks || 0)}</p>
                    </div>
                    <div className="bg-[#1F242E] p-4 rounded-xl border border-white/5">
                        <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block mb-1">Total Folders</span>
                        <p className="text-2xl font-bold text-sky-400">{formatNumber(analyticsData?.totalFolders || 0)}</p>
                    </div>
                    <div className="bg-[#1F242E] p-4 rounded-xl border border-white/5">
                        <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block mb-1">Avg per Folder</span>
                        <p className="text-2xl font-bold text-purple-400">{analyticsData?.avgBookmarksPerFolder.toFixed(1)}</p>
                    </div>
                    <div className="bg-[#1F242E] p-4 rounded-xl border border-white/5">
                        <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block mb-1">AI Accuracy</span>
                        <p className="text-2xl font-bold text-yellow-400">{analyticsData?.aiPerformance.accuracyScore.toFixed(1)}%</p>
                    </div>
                </div>

                {/* AI Performance Metric Cards */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5 mb-6">
                    <div className="bg-[#1F242E] p-3.5 rounded-xl border border-white/5">
                        <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block mb-0.5">Total AI Requests</span>
                        <p className="text-lg font-bold text-cyan-400">{analyticsData?.aiPerformance.totalRequests}</p>
                    </div>
                    <div className="bg-[#1F242E] p-3.5 rounded-xl border border-white/5">
                        <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block mb-0.5">AI Success Rate</span>
                        <p className="text-lg font-bold text-emerald-400">{analyticsData?.aiPerformance.successRate.toFixed(1)}%</p>
                    </div>
                    <div className="bg-[#1F242E] p-3.5 rounded-xl border border-white/5">
                        <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block mb-0.5">Avg Tokens / Request</span>
                        <p className="text-lg font-bold text-orange-400">{formatNumber(Math.round(analyticsData?.aiPerformance.avgTokensPerRequest || 0))}</p>
                    </div>
                </div>

                {/* Charts Grid */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 mb-6">
                    {/* Top 10 Domains */}
                    <div className="bg-[#1F242E] p-4 rounded-xl border border-white/5">
                        <h3 className="text-xs font-bold text-gray-300 uppercase tracking-wider mb-3">Top 10 Domains</h3>
                        <div className="h-56">
                            <Bar data={domainChartData} options={chartOptions} />
                        </div>
                    </div>

                    {/* Bookmarks per Folder */}
                    <div className="bg-[#1F242E] p-4 rounded-xl border border-white/5">
                        <h3 className="text-xs font-bold text-gray-300 uppercase tracking-wider mb-3">Bookmarks per Folder</h3>
                        <div className="h-56">
                            <Bar data={folderChartData} options={chartOptions} />
                        </div>
                    </div>

                    {/* Growth & Categorization Trends */}
                    <div className="bg-[#1F242E] p-4 rounded-xl border border-white/5">
                        <h3 className="text-xs font-bold text-gray-300 uppercase tracking-wider mb-3">Categorization Trends</h3>
                        <div className="h-56">
                            <Line data={growthChartData} options={chartOptions} />
                        </div>
                    </div>

                    {/* Tag Distribution */}
                    <div className="bg-[#1F242E] p-4 rounded-xl border border-white/5">
                        <h3 className="text-xs font-bold text-gray-300 uppercase tracking-wider mb-3">Top Tags Distribution</h3>
                        <div className="h-56">
                            <Doughnut data={tagChartData} options={doughnutOptions} />
                        </div>
                    </div>
                </div>

                {/* Operations & Usage Stats */}
                <div className="bg-[#1F242E] p-4 rounded-xl border border-white/5">
                    <h3 className="text-xs font-bold text-gray-300 uppercase tracking-wider mb-3">Tracked Operations & Usage</h3>
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-xs">
                        <div>
                            <p className="text-gray-500 font-medium">Import Operations</p>
                            <p className="text-base font-bold text-white mt-0.5">{analyticsData?.usageStats.importCount}</p>
                        </div>
                        <div>
                            <p className="text-gray-500 font-medium">Export Operations</p>
                            <p className="text-base font-bold text-white mt-0.5">{analyticsData?.usageStats.exportCount}</p>
                        </div>
                        <div>
                            <p className="text-gray-500 font-medium">Tracked Sessions</p>
                            <p className="text-base font-bold text-white mt-0.5">{analyticsData?.usageStats.totalSessions}</p>
                        </div>
                        <div>
                            <p className="text-gray-500 font-medium">Primary Workflows</p>
                            <p className="text-gray-300 mt-0.5 truncate">{analyticsData?.usageStats.mostUsedFeatures.join(', ')}</p>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default AnalyticsDashboard;
