// models/user.js
const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  return sequelize.define('User', {
    id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    // Optional human-friendly login id (stud1, APAR001, AISHE001, etc.)
    login_id: { type: DataTypes.STRING(255), allowNull: true, unique: true },
    email: { type: DataTypes.STRING(255), allowNull: false, unique: true },
    password_hash: { type: DataTypes.STRING(255), allowNull: false },
    display_name: { type: DataTypes.STRING(255) },
    role: { type: DataTypes.ENUM('student','teacher','institution','government','admin'), defaultValue: 'student' }
  }, {
    tableName: 'users',
    timestamps: true,
    createdAt: 'created_at',
    updatedAt: 'updated_at'
  });
};
