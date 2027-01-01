package tw.bacon.kuricalendar;

import android.app.job.JobInfo;
import android.app.job.JobParameters;
import android.app.job.JobScheduler;
import android.app.job.JobService;
import android.content.ComponentName;
import android.content.Context;
import android.provider.CalendarContract;

/** 手機和 Google 同步完、日曆有變動時，系統會叫醒這裡，提醒和小工具才會跟著換。 */
public class Watch extends JobService {
    private static JobScheduler jobs(Context c) { return c.getSystemService(JobScheduler.class); }
    static void start(Context c) { if (Cal.may(c) && jobs(c).getPendingJob(1) == null && jobs(c).getPendingJob(2) == null) plan(c, 1); }
    private static void plan(Context c, int id) { jobs(c).schedule(new JobInfo.Builder(id, new ComponentName(c, Watch.class)).addTriggerContentUri(new JobInfo.TriggerContentUri(CalendarContract.CONTENT_URI, JobInfo.TriggerContentUri.FLAG_NOTIFY_FOR_DESCENDANTS)).setTriggerContentUpdateDelay(1500).setTriggerContentMaxDelay(10000).build()); }

    @Override public boolean onStartJob(JobParameters p) {
        plan(this, 3 - p.getJobId()); // 觸發式的工作只會跑一次，兩個編號輪流排
        new Thread(() -> { try { Bell.refresh(this); } finally { jobFinished(p, false); } }).start();
        return true;
    }
    @Override public boolean onStopJob(JobParameters p) { return true; }
}
