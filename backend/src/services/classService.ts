import db from '../database/connection';


export class ClassService {
  // Get all classes
  async getClasses(): Promise<string[]> {
    return new Promise((resolve, reject) => {
      db.all('SELECT DISTINCT class FROM servants ORDER BY class', (err, rows: any[]) => {
        if (err) {
          reject(err);
          return;
        }
        
        resolve(rows.map(row => row.class));
      });
    });
  }
}