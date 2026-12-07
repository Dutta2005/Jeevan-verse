import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { randomUUID } from 'node:crypto';

const organizationSchema = new mongoose.Schema({
    name: {
        type: String,
        required: true,
        trim: true
    },
    email: {
        type: String,
        required: true,
        unique: true,
        lowercase: true,
        trim: true
    },
    password: {
        type: String,
        required: true
    },
    description: {
        type: String,
        required: true,
        trim: true
    },
    type: {
        type: String,
        enum: ['hospital', 'ngo', 'research', 'other'],
        required: true
    },
    website: {
        type: String,
        default: null,
        validate: {
            validator: function(v) {
                return v === null || /^(https?:\/\/)?([\da-z\.-]+)\.([a-z\.]{2,6})([\/\w \.-]*)*\/?$/.test(v);
            },
            message: props => `${props.value} is not a valid URL!`
        }
    },
    tokenVersion: { type: Number, default: 0, select: false },
    passwordResetDigest: { type: String, select: false },
    passwordResetExpiresAt: { type: Date, select: false },
    passwordResetRequestedAt: { type: Date, select: false },
    refreshToken: {
        type: String,
        default: null
    }
}, {
    timestamps: true
});


const hideRecovery = (_doc, result) => {
    for (const key of ['tokenVersion', 'passwordResetDigest', 'passwordResetExpiresAt', 'passwordResetRequestedAt']) delete result[key];
    return result;
};
organizationSchema.set('toJSON', { transform: hideRecovery });
organizationSchema.set('toObject', { transform: hideRecovery });

// Password hashing middleware
organizationSchema.pre("save", async function(next) {
    if(!this.isModified("password")) return next();
    const salt = await bcrypt.genSalt(10);
    this.password = await bcrypt.hash(this.password, salt);
    next();
});

// Password comparison method
organizationSchema.methods.isPasswordMatched = async function(password) {
    return await bcrypt.compare(password, this.password);
};

// Access token generation method
organizationSchema.methods.generateAccessToken = function() {
    const expiresIn = process.env.ACCESS_TOKEN_EXPIARY || '86400s';
    console.log(`Generating access token with expiration: ${expiresIn}`);
    return jwt.sign(
        {_id: this._id, email: this.email, name: this.name, tokenVersion: this.tokenVersion || 0},
        process.env.ACCESS_TOKEN_SECRET, 
        {expiresIn}
    );
};

// Refresh token generation method
organizationSchema.methods.generateRefreshToken = function() {
    const expiresIn = process.env.REFRESH_TOKEN_EXPIARY || '864000s';
    console.log(`Generating refresh token with expiration: ${expiresIn}`);
    return jwt.sign(
        {_id: this._id, tokenVersion: this.tokenVersion || 0},
        process.env.REFRESH_TOKEN_SECRET, 
        { expiresIn, jwtid: randomUUID() },
    );
};

export const Organization = mongoose.model('Organization', organizationSchema);
