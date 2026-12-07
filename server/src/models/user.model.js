import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { randomUUID } from 'node:crypto';

const addressSchema = new mongoose.Schema({
    state: { 
        type: String, 
        required: true 
    },
    district: { 
        type: String, 
        required: true 
    },
    city: { 
        type: String, 
        required: true 
    }
});

const userSchema = new mongoose.Schema({
    name: { 
        type: String, 
        required: true 
    },
    phone: { 
        type: String, 
        required: true, 
        unique: true 
    },
    email: { 
        type: String, 
        required: true, 
        unique: true 
    },
    age: { 
        type: Number, 
        required: true 
    },
    canDonate: { 
        type: Boolean, 
        required: true 
    },
    address: { 
        type: addressSchema, 
        required: true 
    },
    status: { 
        type: String, 
        enum: ['doctor', 'medical student', 'others'], 
        required: true 
    },
    info: {
        bloodGroup: { 
            type: String, 
            enum: ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'], 
            required: true 
        },
        height: { 
            type: Number, 
            required: true 
        },
        weight: { 
            type: Number, 
            required: true 
        }
    },
    password: { 
        type: String, 
        required: true 
    },
    tokenVersion: { type: Number, default: 0, select: false },
    passwordResetDigest: { type: String, select: false },
    passwordResetExpiresAt: { type: Date, select: false },
    passwordResetRequestedAt: { type: Date, select: false },
    refreshToken: { 
        type: String 
    }
}, { 
    timestamps: true 
});


const hideRecovery = (_doc, result) => {
    for (const key of ['tokenVersion', 'passwordResetDigest', 'passwordResetExpiresAt', 'passwordResetRequestedAt']) delete result[key];
    return result;
};
userSchema.set('toJSON', { transform: hideRecovery });
userSchema.set('toObject', { transform: hideRecovery });

userSchema.pre("save", async function(next) {
    if(!this.isModified("password")) return next()
    const salt = await bcrypt.genSalt(10)
    this.password = await bcrypt.hash(this.password, salt)
    next()
})

userSchema.methods.isPasswordMatched = async function(password) {
    return await bcrypt.compare(password, this.password)
}

userSchema.methods.generateAccessToken = function() {
    const expiresIn = process.env.ACCESS_TOKEN_EXPIARY || '86400s';
    console.log(`Generating access token with expiration: ${expiresIn}`);
    return jwt.sign({_id: this._id, email: this.email, name: this.name, tokenVersion: this.tokenVersion || 0}, process.env.ACCESS_TOKEN_SECRET, {expiresIn})
}

userSchema.methods.generateRefreshToken = function() {
    const expiresIn = process.env.REFRESH_TOKEN_EXPIARY || '864000s';
    console.log(`Generating refresh token with expiration: ${expiresIn}`);
    return jwt.sign(
        { _id: this._id, tokenVersion: this.tokenVersion || 0 },
        process.env.REFRESH_TOKEN_SECRET,
        { expiresIn, jwtid: randomUUID() },
    );
}


export const User = mongoose.model('User', userSchema);
