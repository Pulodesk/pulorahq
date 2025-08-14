import { getFirestore, collection, addDoc, serverTimestamp } from 'firebase/firestore';
import { db } from '@/lib/firebase';

// Admin email configuration
const ADMIN_EMAIL = 'admin@pulora.com'; // Change this to your actual admin email

export interface GroupNotification {
  type: 'group-full' | 'monthly-summary';
  groupId: string;
  groupName: string;
  groupNumber: number;
  month: string;
  members: string[];
  memberCount: number;
  maxMembers: number;
  createdAt: any;
}

export interface EmailData {
  to: string;
  subject: string;
  body: string;
  groupData?: any;
}

// Function to send email notification (placeholder - you'll need to integrate with your email service)
async function sendEmail(emailData: EmailData): Promise<void> {
  try {
    console.log('📧 Sending email notification:', emailData.subject);
    
    // TODO: Integrate with your email service (SendGrid, AWS SES, etc.)
    // For now, we'll just log the email data
    console.log('📧 Email Details:', {
      to: emailData.to,
      subject: emailData.subject,
      body: emailData.body
    });
    
    // You can integrate with services like:
    // - SendGrid: https://sendgrid.com/
    // - AWS SES: https://aws.amazon.com/ses/
    // - Nodemailer: https://nodemailer.com/
    
  } catch (error) {
    console.error('❌ Error sending email:', error);
  }
}

// Function to notify admin when a group gets full
export async function notifyGroupFull(groupData: any): Promise<void> {
  try {
    const emailData: EmailData = {
      to: ADMIN_EMAIL,
      subject: `🚨 Group ${groupData.groupNumber} is FULL - ${groupData.month}`,
      body: `
🎯 Weekend Getaway Group ${groupData.groupNumber} is now FULL!

📊 Group Details:
- Group Name: ${groupData.name}
- Group Number: ${groupData.groupNumber}
- Month: ${groupData.month}
- Current Members: ${groupData.currentMembers}/${groupData.maxMembers}

👥 Members List:
${groupData.tourMates.map((member: string, index: number) => `${index + 1}. ${member}`).join('\n')}

💰 Revenue: ₦${groupData.currentMembers * 10000}

📅 Next Steps:
- Schedule the outing for the last Saturday of ${groupData.month}
- Send confirmation emails to all members
- Prepare logistics and itinerary

Best regards,
Pulora Team
      `,
      groupData
    };

    await sendEmail(emailData);
    
    // Also save notification to database for tracking
    const notification: GroupNotification = {
      type: 'group-full',
      groupId: groupData.id,
      groupName: groupData.name,
      groupNumber: groupData.groupNumber,
      month: groupData.month,
      members: groupData.tourMates,
      memberCount: groupData.currentMembers,
      maxMembers: groupData.maxMembers,
      createdAt: serverTimestamp()
    };

    await addDoc(collection(db, 'notifications'), notification);
    console.log('✅ Group full notification sent and saved');
    
  } catch (error) {
    console.error('❌ Error notifying group full:', error);
  }
}

// Function to send monthly summary to admin
export async function sendMonthlySummary(month: string): Promise<void> {
  try {
    // Get all weekend getaway groups for the month
    const { getWeekendGetawayGroups } = await import('./groups');
    const groups = await getWeekendGetawayGroups();
    
    const monthGroups = groups.filter(group => group.month === month);
    
    if (monthGroups.length === 0) {
      console.log(`📅 No weekend getaway groups found for ${month}`);
      return;
    }

    let totalMembers = 0;
    let totalRevenue = 0;
    let fullGroups = 0;
    let partialGroups = 0;

    const groupDetails = monthGroups.map(group => {
      const revenue = group.currentMembers * 10000;
      totalMembers += group.currentMembers;
      totalRevenue += revenue;
      
      if (group.currentMembers === group.maxMembers) {
        fullGroups++;
      } else {
        partialGroups++;
      }

      return `
📋 Group ${group.groupNumber}:
- Members: ${group.currentMembers}/${group.maxMembers}
- Revenue: ₦${revenue}
- Status: ${group.currentMembers === group.maxMembers ? 'FULL' : 'PARTIAL'}
- Members: ${group.tourMates.join(', ')}
      `;
    }).join('\n');

    const emailData: EmailData = {
      to: ADMIN_EMAIL,
      subject: `📊 Monthly Summary - Weekend Getaway Groups (${month})`,
      body: `
📊 Monthly Summary Report - ${month}

🎯 Weekend Getaway Groups Overview:
- Total Groups: ${monthGroups.length}
- Full Groups: ${fullGroups}
- Partial Groups: ${partialGroups}
- Total Members: ${totalMembers}
- Total Revenue: ₦${totalRevenue}

${groupDetails}

📈 Summary:
- Average members per group: ${(totalMembers / monthGroups.length).toFixed(1)}
- Fill rate: ${((totalMembers / (monthGroups.length * 20)) * 100).toFixed(1)}%

📅 Next Month Planning:
- Consider ${fullGroups === 2 ? 'increasing capacity' : 'marketing efforts'}
- Review pricing strategy
- Plan logistics for upcoming month

Best regards,
Pulora Team
      `
    };

    await sendEmail(emailData);
    
    // Save monthly summary notification
    const notification: GroupNotification = {
      type: 'monthly-summary',
      groupId: 'monthly-summary',
      groupName: `Monthly Summary - ${month}`,
      groupNumber: 0,
      month,
      members: [],
      memberCount: totalMembers,
      maxMembers: monthGroups.length * 20,
      createdAt: serverTimestamp()
    };

    await addDoc(collection(db, 'notifications'), notification);
    console.log('✅ Monthly summary sent and saved');
    
  } catch (error) {
    console.error('❌ Error sending monthly summary:', error);
  }
}

// Function to check if group is full and notify admin
export async function checkAndNotifyGroupFull(groupData: any): Promise<boolean> {
  try {
    if (groupData.currentMembers >= groupData.maxMembers) {
      console.log(`🚨 Group ${groupData.groupNumber} is FULL! Notifying admin...`);
      await notifyGroupFull(groupData);
      return true;
    }
    return false;
  } catch (error) {
    console.error('❌ Error checking group full status:', error);
    return false;
  }
} 