/**
 * Alert Service for handling overdue tasks and delayed employee notifications
 */
const AlertService = {
  /**
   * Log overdue task alerts to the console
   * @param {Array} overdueTasks - List of overdue tasks
   */
  logOverdueTasks: (overdueTasks) => {
    if (!overdueTasks || overdueTasks.length === 0) {
      console.log('No overdue tasks found');
      return;
    }
    
    console.warn(`⚠️ ALERT: ${overdueTasks.length} overdue tasks detected`);
    overdueTasks.forEach(task => {
      const daysOverdue = Math.ceil((new Date() - new Date(task.dueDate)) / (1000 * 60 * 60 * 24));
      console.warn(`Task "${task.title}" for ${task.userName} is ${daysOverdue} days overdue (Priority: ${task.priority})`);
    });
  },

  /**
   * Log delayed employee alerts to the console
   * @param {Array} delayedEmployees - List of delayed employees
   */
  logDelayedEmployees: (delayedEmployees) => {
    if (!delayedEmployees || delayedEmployees.length === 0) {
      console.log('No delayed employees found');
      return;
    }
    
    console.warn(`⚠️ ALERT: ${delayedEmployees.length} employees are delayed in their onboarding process`);
    delayedEmployees.forEach(employee => {
      console.warn(`Employee ${employee.name} is delayed with ${employee.completionPercentage}% completion and ${employee.overdueTasksCount} overdue tasks`);
    });
  },

  /**
   * Process alerts for both overdue tasks and delayed employees
   * @param {Object} data - Dashboard data containing tasks and employee information
   */
  processAlerts: (data) => {
    // Process overdue tasks
    const overdueTasks = data.tasks?.filter(task => 
      new Date(task.dueDate) < new Date() && 
      ['pending', 'in_progress'].includes(task.status)
    ) || [];
    
    if (overdueTasks.length > 0) {
      AlertService.logOverdueTasks(overdueTasks);
    }
    
    // Process delayed employees
    const delayedEmployees = data.employees?.filter(emp => 
      emp.status === 'delayed'
    ) || [];
    
    if (delayedEmployees.length > 0) {
      AlertService.logDelayedEmployees(delayedEmployees);
    }
    
    return {
      overdueTasks,
      delayedEmployees
    };
  }
};

module.exports = AlertService;